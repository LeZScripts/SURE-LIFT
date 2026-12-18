# LIFT — Leveraging Insights for Financial Transformation

A local interview prototype. Click **My LIFT → Try 3 cards → Build plan** in public/index.html for an offline demo. Opening the HTML directly supports manual planning and the four demo profiles. It does not save data.

## Run the full app on Linux

Use Python 3.11+ and Node 20+. Install poppler-utils for the optional PDF import. From the project folder run

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
npm start
```

Open http://127.0.0.1:3000 and choose **My LIFT**. The bundled page is already built. After editing the UI or shared logic run npm install and npm run build. The original Node demo API is separately available via npm run legacy on the same port when FastAPI is stopped.

## Demo walkthrough

1. Register a test username and a password of at least 10 characters. Use fictional data only.
2. Choose **Try 3 cards**. The ₹20,000 extra budget goes to the 90% card, bringing it down to 50%. Combined utilization falls from 50% to 40%. A larger budget starts sharing payments across the two highest cards.
3. Add due dates and an optional reported score. Save two different dates with scores to see the progress chart. Click any saved date to load it. Saving the same date prompts for replacement.
4. Try an unlocked, text-based PDF up to 5 MB. The parser checks the first 25 pages for separate lines labelled CIBIL Score, Credit age (months), Missed payments and Enquiries. For card entries use separate Card: blocks with Credit limit and Current balance lines in whole rupees. Review fields before applying. Unsupported layouts and scans need manual entry.
5. Compare loan rates using the separate editable loan example. Loan rates do not follow automatically from a LIFT estimate.

## Data and limitations

The React workspace uses FastAPI, local SQLite and the same JavaScript planner as the standalone page. FastAPI invokes Node for a plan. No external AI or credit bureau service receives report data. The PDF is processed in memory. SQLite stores submitted check-ins in data/lift.db without database encryption. Passwords use scrypt and session cookies last eight hours. Reminders appear inside the plan only. Sign out after the demo. Keep this prototype local.

The solver minimizes the largest card utilization after whole-rupee payments. It assumes mandatory payments have already been made and does not optimize interest. The rule-based estimate uses aggregate utilization, so redistribution alone does not change the estimate.

## Tests

```bash
npm test
python3 -m unittest discover -s tests -v
```
