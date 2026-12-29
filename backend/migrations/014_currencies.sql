-- Accounts in other currencies (first one: RBS, in pounds).
-- The balance the bank file ends on, for banks whose export includes it.
ALTER TABLE statements ADD COLUMN closing_balance REAL;

-- Euros for one unit of `currency`. as_of is the day it's for. Rates
-- stay once saved, so the month-end rate of a past month never changes.
CREATE TABLE exchange_rates (
  currency TEXT NOT NULL,
  as_of TEXT NOT NULL,
  rate REAL NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('api', 'manual')),
  PRIMARY KEY (currency, as_of)
);

-- What a starting figure in several currencies was made of, as JSON:
-- [{ "currency": "GBP", "amount": 100, "rate": 1.15 }]. `amount` stays the total in euros.
ALTER TABLE savings_entries ADD COLUMN parts TEXT;
