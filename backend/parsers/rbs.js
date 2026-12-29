import { parse as parseCsv } from 'csv-parse/sync'

// RBS online banking "Download transactions" CSV export.
//   Date,Type,Description,Value,Balance,Account Name,Account Number
//   24 Dec 2026,POS,"1234 23DEC26 CD , BOOKSHOP , EDINBURGH GB",-12.50,87.50,SMITH J,000000-12345678
//
// Quirks seen in a real export:
// - Newest row first. Rows are returned oldest first, so the last one has the closing balance
// - Card payments start with the card's last four digits and the purchase date, then the
//   merchant and place, separated by " , "
// - "Date" is when the bank booked it, which can be days after the purchase. It's the date
//   used here, because it's the one the balance and the export's date range follow
// - The balance is checked against every amount, so a wrong sign or a missing row is noticed

const REQUIRED_COLUMNS = ['Date', 'Type', 'Description', 'Value', 'Balance', 'Account Number']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const CARD_PREFIX = /^\d{4} \d{2}[A-Z]{3}\d{2}(?: [A-Z]{1,3})?\s*,\s*/

function parseDate(text) {
  const match = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})$/.exec(text.trim())
  const month = match ? MONTHS.indexOf(match[2].toLowerCase()) + 1 : 0
  if (!month) throw new Error(`Couldn’t read the date “${text}” in this RBS file`)
  return `${match[3]}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`
}

// In pence, so adding up is exact
function parsePence(text, column) {
  const cleaned = text.replace(/[,\s£]/g, '')
  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`Couldn’t read the ${column.toLowerCase()} “${text}” in this RBS file`)
  }
  return Math.round(Number(cleaned) * 100)
}

// "1234 23DEC26 CD , BOOKSHOP , EDINBURGH GB" -> "BOOKSHOP"
function shortName(description) {
  return description.replace(CARD_PREFIX, '').split(/\s,\s/)[0].trim()
}

// Each balance is the one before it plus the row's amount
function balancesAddUp(rows) {
  return rows.every((row, i) => i === 0 || row.balance === rows[i - 1].balance + row.value)
}

export function parse(fileContent) {
  const records = parseCsv(fileContent, {
    bom: true,
    columns: (header) => header.map((col) => col.trim()),
    skip_empty_lines: true,
    trim: true
  })

  if (records.length === 0) {
    throw new Error('CSV appears to be empty')
  }
  const missingColumns = REQUIRED_COLUMNS.filter((col) => !(col in records[0]))
  if (missingColumns.length > 0) {
    throw new Error(`File doesn't match expected RBS format — missing columns: ${missingColumns.join(', ')}`)
  }
  if (new Set(records.map((row) => row['Account Number'])).size > 1) {
    throw new Error('This file has more than one account in it. Download each account on its own.')
  }

  const rows = records.map((row) => ({
    record: row,
    date: parseDate(row['Date']),
    value: parsePence(row['Value'], 'Value'),
    balance: parsePence(row['Balance'], 'Balance')
  }))

  const reversed = [...rows].reverse()
  const oldestFirst = [reversed, rows].find(balancesAddUp)
  if (!oldestFirst) {
    throw new Error('The amounts in this RBS file don’t add up to its balances. Download it again and retry.')
  }

  return oldestFirst.map(({ record, date, value, balance }) => {
    const rawDescription = record['Description'] || record['Type']
    return {
      date,
      rawDescription,
      displayName: shortName(rawDescription) || rawDescription,
      amount: Math.abs(value) / 100,
      isOutflow: value < 0,
      balance: balance / 100,
      accountNumber: record['Account Number'].split('-').at(-1).trim()
    }
  })
}
