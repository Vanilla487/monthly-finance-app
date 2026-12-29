import { parse as parseN26 } from './parsers/n26.js'
import { parse as parseApoBank } from './parsers/apobank.js'
import { parse as parseRbs } from './parsers/rbs.js'

// currency: what the bank's files are in. Other currencies are converted to euros on upload
export const BANK_REGISTRY = {
  n26: { label: 'N26', currency: 'EUR', parserModule: parseN26 },
  apobank: { label: 'apoBank', currency: 'EUR', parserModule: parseApoBank },
  rbs: { label: 'RBS', currency: 'GBP', parserModule: parseRbs }
}

export function isValidBankType(bankType) {
  return Object.prototype.hasOwnProperty.call(BANK_REGISTRY, bankType)
}

export function getParserForBankType(bankType) {
  if (!isValidBankType(bankType)) {
    throw new Error(`Statements from this bank can no longer be imported (bank type: '${bankType}')`)
  }
  return BANK_REGISTRY[bankType].parserModule
}

export function getBankLabel(bankType) {
  return isValidBankType(bankType) ? BANK_REGISTRY[bankType].label : bankType
}

export function getBankCurrency(bankType) {
  return isValidBankType(bankType) ? BANK_REGISTRY[bankType].currency : 'EUR'
}

export function listBankTypes() {
  return Object.entries(BANK_REGISTRY).map(([bankType, entry]) => ({ bankType, label: entry.label, currency: entry.currency }))
}
