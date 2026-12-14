"""Writes data/q8_q10_rows.json: one compact row per sale, for the Q8 to Q10 controls.

Reads data/college_town_home_sales.csv (read-only). Each row keeps only what Q8 to Q10
need, keyed by listing_id. The page recomputes results from these rows when a visitor
changes an input, so every value comes from the dataset.

Row layout (the "fields" list names the columns in the same order):
  listing_id, price, city index, days on market or null, sale month "YYYY-MM" or null,
  campus area index, bedrooms, miles to campus or null

Run from the repository root:
    python3 scripts/q8_q10_data.py
"""
import csv
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "q8_q10_rows.json"

with SOURCE.open(newline="", encoding="utf-8") as f:
    records = list(csv.DictReader(f))

ids = [r["listing_id"] for r in records]
if len(ids) != len(set(ids)):
    raise SystemExit("listing_id is not unique; stop and decide how to key the rows.")

cities = sorted({f"{r['city']}, {r['state']}" for r in records})
campuses = sorted({r["university"] for r in records})
city_index = {c: i for i, c in enumerate(cities)}
campus_index = {c: i for i, c in enumerate(campuses)}

rows = []
for r in records:
    price = int(r["sale_price"])
    dom = None
    if r["list_date"] and r["contract_date"]:
        dom = (date.fromisoformat(r["contract_date"]) - date.fromisoformat(r["list_date"])).days
    month = r["sale_date"][:7] if r["sale_date"] else None
    miles = float(r["miles_to_campus"]) if r["miles_to_campus"] else None
    rows.append([
        r["listing_id"],
        price,
        city_index[f"{r['city']}, {r['state']}"],
        dom,
        month,
        campus_index[r["university"]],
        int(r["beds"]),
        miles,
    ])

result = {
    "source": "data/college_town_home_sales.csv",
    "fields": ["listing_id", "price", "city", "days_on_market", "sale_month", "campus", "beds", "miles_to_campus"],
    "cities": cities,
    "campuses": campuses,
    "rows": rows,
}

with OUTPUT.open("w", encoding="utf-8") as f:
    json.dump(result, f, separators=(",", ":"))
    f.write("\n")

print(f"Wrote {OUTPUT.relative_to(ROOT)}: {len(rows)} rows, {len(cities)} cities, {len(campuses)} campus areas")
