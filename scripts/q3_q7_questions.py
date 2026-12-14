"""Writes data/q3_q7_questions.json: the numbers for Q3 to Q7 on index.html.

Reads data/college_town_home_sales.csv (read-only). Rules shared by all questions:
- A valid sale price is from $10,000 to $5,000,000 inclusive.
- A city is its city name plus its state. A campus area is the university column.
- The sale year is taken from sale_date.
- listing_id is the key. Rows that share a street address stay separate.
- Ties are reported in full: every tied city or campus area is listed.

Q3 uses all rows, and the valid-price rows, for city mean sale prices and ranks.
Q4 uses valid-price sales for campus-area medians in 2024 and 2025.
Q5 uses valid-price sales with list_date and contract_date for median days on market.
Q6 uses valid-price sales with 0 < tax_annual_amount < 10% of sale_price.
Q7 uses valid-price sales for every bedroom count in the data, so the page can switch
   between them. Each count gives every city's median and number of sales.

Run from the repository root:
    python3 scripts/q3_q7_questions.py
"""
import csv
import json
import statistics
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "q3_q7_questions.json"
MIN_PRICE = 10_000
MAX_PRICE = 5_000_000


def load():
    out = []
    with SOURCE.open(newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            out.append({
                "listing_id": r["listing_id"],
                "city": f"{r['city']}, {r['state']}",
                "campus": r["university"],
                "price": int(r["sale_price"]),
                "sale_year": int(r["sale_date"][:4]) if r["sale_date"] else None,
                "beds": int(r["beds"]) if r["beds"] else None,
                "list_date": date.fromisoformat(r["list_date"]) if r["list_date"] else None,
                "contract_date": date.fromisoformat(r["contract_date"]) if r["contract_date"] else None,
                "tax": float(r["tax_annual_amount"]) if r["tax_annual_amount"] else None,
            })
    return out


def valid(r):
    return MIN_PRICE <= r["price"] <= MAX_PRICE


def ranks(means):
    """Competition ranking, rank 1 = highest mean. Ties share a rank."""
    ordered = sorted(means.items(), key=lambda kv: kv[1], reverse=True)
    out = {}
    for city, m in ordered:
        out[city] = 1 + sum(1 for _, v in ordered if v > m)
    return out


def group(rows, key):
    g = {}
    for r in rows:
        g.setdefault(key(r), []).append(r)
    return g


def tied_extremes(values, pick):
    """values: {name: number}. Returns (extreme value, sorted names tied at it)."""
    target = pick(values.values())
    return target, sorted(k for k, v in values.items() if v == target)


rows = load()
total = len(rows)
valid_rows = [r for r in rows if valid(r)]

# ---------- Q3: city mean ranks, all rows vs valid rows ----------
cities = sorted({r["city"] for r in rows})
mean_all = {c: statistics.fmean(r["price"] for r in rows if r["city"] == c) for c in cities}
mean_valid = {c: statistics.fmean(r["price"] for r in valid_rows if r["city"] == c) for c in cities}
rank_all = ranks(mean_all)
rank_valid = ranks(mean_valid)
q3_cities = []
for c in sorted(cities, key=lambda c: rank_valid[c]):
    q3_cities.append({
        "label": c,
        "sales_all": sum(1 for r in rows if r["city"] == c),
        "sales_valid": sum(1 for r in valid_rows if r["city"] == c),
        "mean_all": round(mean_all[c], 2),
        "mean_valid": round(mean_valid[c], 2),
        "rank_all": rank_all[c],
        "rank_valid": rank_valid[c],
        # positive = moved up under the valid-price rule, negative = moved down
        "positions_moved": rank_all[c] - rank_valid[c],
    })
q3_changed = [c for c in q3_cities if c["positions_moved"] != 0]
q3_changed.sort(key=lambda c: (-abs(c["positions_moved"]), c["label"]))

# ---------- Q4: campus-area medians, 2024 vs 2025 ----------
campuses = sorted({r["campus"] for r in rows})
q4_rows = []
for camp in campuses:
    p24 = [r["price"] for r in valid_rows if r["campus"] == camp and r["sale_year"] == 2024]
    p25 = [r["price"] for r in valid_rows if r["campus"] == camp and r["sale_year"] == 2025]
    m24 = statistics.median(p24)
    m25 = statistics.median(p25)
    q4_rows.append({
        "campus": camp,
        "sales_2024": len(p24),
        "sales_2025": len(p25),
        "median_2024": m24,
        "median_2025": m25,
        "pct_change": (m25 - m24) / m24 * 100,
    })
q4_rows.sort(key=lambda c: c["pct_change"], reverse=True)
q4_pct = {c["campus"]: c["pct_change"] for c in q4_rows}
q4_top_value, q4_top_names = tied_extremes(q4_pct, max)
q4_decreases = [c for c in q4_rows if c["pct_change"] < 0]

# ---------- Q5: median days on market, by campus area ----------
q5_days = {}
q5_counts = {}
for camp in campuses:
    days = [(r["contract_date"] - r["list_date"]).days for r in valid_rows
            if r["campus"] == camp and r["list_date"] and r["contract_date"]]
    q5_counts[camp] = len(days)
    q5_days[camp] = statistics.median(days)
q5_rows = sorted(({"campus": c, "sales": q5_counts[c], "median_days": q5_days[c]} for c in campuses),
                 key=lambda c: c["median_days"])
fast_value, fast_names = tied_extremes(q5_days, min)
slow_value, slow_names = tied_extremes(q5_days, max)

# ---------- Q6: property-tax burden, by campus area ----------
q6_rows = []
for camp in campuses:
    qual = [r for r in valid_rows if r["campus"] == camp and r["tax"] is not None
            and r["tax"] > 0 and r["tax"] < 0.1 * r["price"]]
    tax_sum = sum(r["tax"] for r in qual)
    price_sum = sum(r["price"] for r in qual)
    q6_rows.append({
        "campus": camp,
        "sales": len(qual),
        "tax_sum": round(tax_sum, 2),
        "price_sum": price_sum,
        "burden_pct": tax_sum / price_sum * 100,
    })
q6_rows.sort(key=lambda c: c["burden_pct"], reverse=True)
q6_pct = {c["campus"]: c["burden_pct"] for c in q6_rows}
q6_high_value, q6_high_names = tied_extremes(q6_pct, max)
q6_low_value, q6_low_names = tied_extremes(q6_pct, min)
q6_excluded = len(valid_rows) - sum(c["sales"] for c in q6_rows)

# ---------- Q7: every bedroom count, by city ----------
# Every count from the smallest to the largest bedroom count in the data, so a count with no
# qualifying sales is still offered and shows the empty state.
bed_values = [r["beds"] for r in valid_rows if r["beds"] is not None]
bed_counts = list(range(min(bed_values), max(bed_values) + 1))
q7_by_beds = {}
for b in bed_counts:
    per_city = []
    for c in cities:
        prices = [r["price"] for r in valid_rows if r["city"] == c and r["beds"] == b]
        per_city.append({
            "label": c,
            "sales": len(prices),
            "median_sale_price": statistics.median(prices) if prices else None,
        })
    available = {x["label"]: x["median_sale_price"] for x in per_city if x["median_sale_price"] is not None}
    if available:
        low_value, low_names = tied_extremes(available, min)
    else:
        low_value, low_names = None, []
    q7_by_beds[str(b)] = {
        "beds": b,
        "total_sales": sum(x["sales"] for x in per_city),
        "cities_with_sales": len(available),
        "cities": sorted(per_city, key=lambda x: (x["median_sale_price"] is None,
                                                  x["median_sale_price"] or 0, x["label"])),
        "lowest_median": low_value,
        "lowest_cities": low_names,
    }

result = {
    "source": "data/college_town_home_sales.csv",
    "rows_in_file": total,
    "valid_price_rule": f"Sales from ${MIN_PRICE:,} to ${MAX_PRICE:,} inclusive.",
    "valid_rows": len(valid_rows),
    "q3": {
        "question": "How do city rankings change under the price rule?",
        "cities": q3_cities,
        "changed": [c["label"] for c in q3_changed],
        "changes": q3_changed,
    },
    "q4": {
        "question": "How did median sale prices change from 2024 to 2025?",
        "campuses": q4_rows,
        "largest_increase": {"value": q4_top_value, "campuses": q4_top_names},
        "decreases": [c["campus"] for c in q4_decreases],
    },
    "q5": {
        "question": "Which campus areas sell fastest and slowest?",
        "rule": "Days on market = contract_date - list_date, in days. Sales need both dates.",
        "campuses": q5_rows,
        "fastest": {"value": fast_value, "campuses": fast_names},
        "slowest": {"value": slow_value, "campuses": slow_names},
    },
    "q6": {
        "question": "Which campus areas have the highest and lowest property-tax burden?",
        "rule": "Valid price, and 0 < tax_annual_amount < 10% of sale_price. Burden = sum of tax / sum of sale_price.",
        "campuses": q6_rows,
        "excluded_valid_sales": q6_excluded,
        "highest": {"value": q6_high_value, "campuses": q6_high_names},
        "lowest": {"value": q6_low_value, "campuses": q6_low_names},
    },
    "q7": {
        "question": "Which city has the lowest median sale price for a selected bedroom count?",
        "bed_counts": bed_counts,
        "default_beds": 3,
        "by_beds": q7_by_beds,
    },
}

with OUTPUT.open("w", encoding="utf-8") as f:
    json.dump(result, f, indent=2)
    f.write("\n")

print(f"Wrote {OUTPUT.relative_to(ROOT)}; rows {total}, valid {len(valid_rows)}")
