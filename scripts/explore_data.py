"""Writes data/explore_rows.json: the fields the Explore section filters on.

Reads data/college_town_home_sales.csv (read-only). One compact row per sale, keyed by
listing_id. The page recomputes Explore results from these rows when a visitor changes a
control, so every number comes from the dataset.

Row layout (the "fields" list names the columns in the same order):
  listing_id, sale price, city index, campus index, sale month "YYYY-MM" or null,
  bedrooms, miles to campus or null, days on market or null, has_basement 1/0 or null

The "locations" block gives each city and campus area its position for the map: the median
latitude and longitude of all its sales (every row, no filter), and its sales count.

Run from the repository root:
    python3 scripts/explore_data.py
"""
import csv
import json
import statistics
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "explore_rows.json"

with SOURCE.open(newline="", encoding="utf-8") as f:
    records = list(csv.DictReader(f))

ids = [r["listing_id"] for r in records]
if len(ids) != len(set(ids)):
    raise SystemExit("listing_id is not unique; stop and decide how to key the rows.")

city_labels = sorted({f"{r['city']}, {r['state']}" for r in records})
campus_labels = sorted({r["university"] for r in records})
city_index = {c: i for i, c in enumerate(city_labels)}
campus_index = {c: i for i, c in enumerate(campus_labels)}

HAS_BASEMENT = {"1": 1, "0": 0, "": None}
rows = []
city_coords = {c: ([], []) for c in city_labels}
campus_coords = {c: ([], []) for c in campus_labels}
city_counts = {c: 0 for c in city_labels}
campus_counts = {c: 0 for c in campus_labels}

for r in records:
    city = f"{r['city']}, {r['state']}"
    campus = r["university"]
    dom = None
    if r["list_date"] and r["contract_date"]:
        dom = (date.fromisoformat(r["contract_date"]) - date.fromisoformat(r["list_date"])).days
    rows.append([
        r["listing_id"],
        int(r["sale_price"]),
        city_index[city],
        campus_index[campus],
        r["sale_date"][:7] if r["sale_date"] else None,
        int(r["beds"]),
        float(r["miles_to_campus"]) if r["miles_to_campus"] else None,
        dom,
        HAS_BASEMENT[r["has_basement"].strip()],
    ])
    city_coords[city][0].append(float(r["latitude"]))
    city_coords[city][1].append(float(r["longitude"]))
    campus_coords[campus][0].append(float(r["latitude"]))
    campus_coords[campus][1].append(float(r["longitude"]))
    city_counts[city] += 1
    campus_counts[campus] += 1

def locations(labels, coords, counts):
    return [{
        "label": label,
        "lat": round(statistics.median(coords[label][0]), 5),
        "lon": round(statistics.median(coords[label][1]), 5),
        "sales": counts[label],
    } for label in labels]

MISSING_FIELDS = ["list_date", "contract_date", "sale_date", "sale_price", "beds", "miles_to_campus",
                  "has_basement", "tax_annual_amount", "latitude", "longitude"]
missing = {f: sum(1 for r in records if not r[f].strip()) for f in MISSING_FIELDS}

result = {
    "source": "data/college_town_home_sales.csv",
    "rows_in_file": len(records),
    "missing": missing,
    "fields": ["listing_id", "price", "city", "campus", "sale_month", "beds", "miles_to_campus",
               "days_on_market", "has_basement"],
    "cities": city_labels,
    "campuses": campus_labels,
    "locations": {
        "city": locations(city_labels, city_coords, city_counts),
        "campus": locations(campus_labels, campus_coords, campus_counts),
    },
    "rows": rows,
}

with OUTPUT.open("w", encoding="utf-8") as f:
    json.dump(result, f, separators=(",", ":"))
    f.write("\n")

print(f"Wrote {OUTPUT.relative_to(ROOT)}: {len(rows)} rows, {len(city_labels)} cities, {len(campus_labels)} campus areas")
