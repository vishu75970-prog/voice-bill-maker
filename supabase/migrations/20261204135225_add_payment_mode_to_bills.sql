/*
# Add payment mode and udhaar (credit) fields to bills

1. Modified Tables
- `bills`
  - `payment_mode` (text, not null, default 'cash') — 'cash' (Cash/UPI) or 'udhaar' (credit)
  - `customer_name` (text, nullable) — customer name for udhaar bills
  - `paid_at` (timestamptz, nullable) — when a udhaar bill was marked paid
2. Security
- No policy changes: existing RLS policies and grants cover the new columns.
3. Indexes
- `idx_bills_payment_mode` on `payment_mode` for khata (pending udhaar) queries.
4. Notes
- Cash Bikri for a day = cash-mode bills created that day + udhaar bills paid that day.
- Udhaar Bikri for a day = udhaar-mode bills created that day (paid_at is null until marked).
*/

ALTER TABLE bills ADD COLUMN IF NOT EXISTS payment_mode text NOT NULL DEFAULT 'cash';
ALTER TABLE bills ADD COLUMN IF NOT EXISTS customer_name text;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS paid_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_bills_payment_mode ON bills (payment_mode);
