# Monthly

Personal finance dashboard — upload bank CSVs, categorize, view spend.

## Dev setup

### Backend
cd backend && npm install && npm run dev

### Frontend
cd frontend && npm install && npm run dev

### Tests
cd backend && npm test

Tests use an in-memory database, never `backend/data/monthly.sqlite`.

### Banks
N26 and apoBank (euros), RBS (pounds, converted to euros on upload at the rate of the month's last day). Rates come from [frankfurter.dev](https://frankfurter.dev): only the currency and the date are sent, never balances or transactions. If it can't be reached, Monthly asks you for the rate.

### Your data
Everything is in `backend/data/monthly.sqlite`. When an update changes the database, the app first saves a copy next to it, named `backup-before-….sqlite`. To go back, stop the backend and replace `monthly.sqlite` with that copy (and delete any `monthly.sqlite-wal` / `-shm` files).

To clear everything except your rules (and the categories they use): stop the backend, then run `npm run reset` in `backend/`. It saves a backup first.
