-- MON-60: rules for incoming money and matching on the other side's IBAN.
ALTER TABLE rules ADD COLUMN direction TEXT NOT NULL DEFAULT 'any'
  CHECK (direction IN ('out', 'in', 'any'));
ALTER TABLE rules ADD COLUMN counterparty_iban TEXT;
-- Rules made before this only ever applied to outgoing money; keep it that way.
UPDATE rules SET direction = 'out';

ALTER TABLE transactions ADD COLUMN counterparty_iban TEXT;
-- The N26 Space (pot) a row belongs to
ALTER TABLE transactions ADD COLUMN space_name TEXT;
