"""Writes data/city_price_questions.json: the numbers for Q1 and Q2 on index.html.

Reads data/college_town_home_sales.csv (read-only). A city is a city plus its state.

Q1: median sale price for every city, using sales from $10,000 to $5,000,000 inclusive.
    Sales outside that range are left out.
Q2: mean and median sale price for every city, using ALL rows (no rule is applied to
    prices). Gap = (mean - median) / median. Also records the checks used to explain
    the largest positive gap.

Run from the repository root:
    python3 scripts/city_price_questions.py
"""
import csv
import json
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "city_price_questions.json"
Q1_MIN = 10_000
Q1_MAX = 5_000_000


def load_rows():
    rows = []
    with SOURCE.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            text = row["sale_price"].strip()
            if not text:
                raise SystemExit(f"Blank sale_price on listing {row['listing_id']}; stop and decide a rule.")
            living = row["living_area_sqft"].strip()
            rows.append({
                "listing_id": row["listing_id"],
                "label": f"{row['city']}, {row['state']}",
                "price": int(text),  # every price in the file is a whole number of dollars
                "assessed": int(row["tax_assessed_value"]) if row["tax_assessed_value"].strip() else None,
                "living_area": float(living) if living else None,
            })
    return rows


def group(rows):
    by_city = {}
    for r in rows:
        by_city.setdefault(r["label"], []).append(r)
    return by_city


def gap_of(prices):
    med = statistics.median(prices)
    mean = statistics.fmean(prices)
    return mean, med, (mean - med) / med


rows = load_rows()
total = len(rows)

# ---- Q1 -------------------------------------------------------------------
q1_rows = [r for r in rows if Q1_MIN <= r["price"] <= Q1_MAX]
q1_cities = []
for label, rs in group(q1_rows).items():
    prices = [r["price"] for r in rs]
    q1_cities.append({
        "label": label,
        "sales_used": len(prices),
        "median_sale_price": statistics.median(prices),
    })
q1_cities.sort(key=lambda c: c["median_sale_price"], reverse=True)

q1_below = sum(1 for r in rows if r["price"] < Q1_MIN)
q1_above = sum(1 for r in rows if r["price"] > Q1_MAX)

# ---- Q2 -------------------------------------------------------------------
q2_cities = []
by_city_all = group(rows)
for label, rs in by_city_all.items():
    prices = [r["price"] for r in rs]
    mean, med, gap = gap_of(prices)
    q2_cities.append({
        "label": label,
        "sales_used": len(prices),
        "mean_sale_price": round(mean, 2),
        "median_sale_price": med,
        "gap": round(gap, 6),
    })
q2_cities.sort(key=lambda c: c["gap"], reverse=True)
top = q2_cities[0]
second = q2_cities[1]

top_rows = by_city_all[top["label"]]
top_sale = max(top_rows, key=lambda r: r["price"])
others = [r["price"] for r in top_rows if r["listing_id"] != top_sale["listing_id"]]
gap_wo_top_mean, _, gap_wo_top = gap_of(others)

over5m_top = sum(1 for r in top_rows if r["price"] > Q1_MAX)
under_cap_top = [r["price"] for r in top_rows if r["price"] <= Q1_MAX]
_, _, gap_wo_over5m_top = gap_of(under_cap_top)

# Ranking when sales over $5,000,000 are removed from every city (a sensitivity check)
gaps_wo_over5m = []
for label, rs in by_city_all.items():
    prices = [r["price"] for r in rs if r["price"] <= Q1_MAX]
    _, _, g = gap_of(prices)
    gaps_wo_over5m.append((g, label))
gaps_wo_over5m.sort(reverse=True)

living_values = [r["living_area"] for r in rows if r["living_area"] is not None]

result = {
    "source": "data/college_town_home_sales.csv",
    "rows_in_file": total,
    "city_definition": "A city is its city name plus its two-letter state code.",
    "q1": {
        "question": "Median sale price for every city, using sales from $10,000 to $5,000,000 inclusive.",
        "rule": "Sales under $10,000 or over $5,000,000 are left out.",
        "min_price": Q1_MIN,
        "max_price": Q1_MAX,
        "rows_used": len(q1_rows),
        "rows_below_min": q1_below,
        "rows_above_max": q1_above,
        "cities": q1_cities,
        "highest": {"label": q1_cities[0]["label"], "median_sale_price": q1_cities[0]["median_sale_price"]},
        "lowest": {"label": q1_cities[-1]["label"], "median_sale_price": q1_cities[-1]["median_sale_price"]},
    },
    "q2": {
        "question": "Mean and median sale price for every city, using all rows, and the largest positive gap (mean - median) / median.",
        "rule": "All rows are used. No price rule is applied.",
        "cities": q2_cities,
        "largest_gap": {
            "label": top["label"],
            "sales_used": top["sales_used"],
            "mean_sale_price": top["mean_sale_price"],
            "median_sale_price": top["median_sale_price"],
            "gap": top["gap"],
            "sales_over_5000000": over5m_top,
            "largest_sale": {
                "listing_id": top_sale["listing_id"],
                "price": top_sale["price"],
                "times_the_median": round(top_sale["price"] / top["median_sale_price"], 1),
                "living_area_sqft": top_sale["living_area"],
                "tax_assessed_value": top_sale["assessed"],
            },
            "gap_without_largest_sale": round(gap_wo_top, 6),
            "mean_without_largest_sale": round(gap_wo_top_mean, 2),
            "gap_without_sales_over_5000000": round(gap_wo_over5m_top, 6),
        },
        "second_largest_gap": {"label": second["label"], "gap": second["gap"]},
        "ranking_without_sales_over_5000000": {
            "top_label": gaps_wo_over5m[0][1],
            "top_gap": round(gaps_wo_over5m[0][0], 6),
            "second_label": gaps_wo_over5m[1][1],
            "second_gap": round(gaps_wo_over5m[1][0], 6),
        },
        "dataset_median_living_area_sqft": statistics.median(living_values),
    },
}

with OUTPUT.open("w", encoding="utf-8") as f:
    json.dump(result, f, indent=2)
    f.write("\n")

# Printed so the numbers can be checked by eye
print(f"Wrote {OUTPUT.relative_to(ROOT)}")
print(f"Rows in file: {total}; Q1 rows used: {len(q1_rows)} (below {Q1_MIN:,}: {q1_below}; above {Q1_MAX:,}: {q1_above})")
print("\nQ1 median sale price, $10,000 to $5,000,000 inclusive:")
for c in q1_cities:
    print(f"  {c['label']:<20} sales {c['sales_used']:>5}  median {c['median_sale_price']:>12,.1f}")
print("\nQ2 all rows, sorted by gap:")
for c in q2_cities:
    print(f"  {c['label']:<20} sales {c['sales_used']:>5}  mean {c['mean_sale_price']:>12,.2f}  median {c['median_sale_price']:>12,.1f}  gap {c['gap']*100:6.2f}%")
print(f"\nLargest gap: {top['label']} at {top['gap']*100:.2f}%")
print(f"  largest sale {top_sale['listing_id']}: ${top_sale['price']:,} = {top_sale['price']/top['median_sale_price']:.1f} x median")
print(f"  gap without that sale: {gap_wo_top*100:.2f}%")
print(f"  sales over $5,000,000 in {top['label']}: {over5m_top}; gap without them: {gap_wo_over5m_top*100:.2f}%")
print(f"  ranking without sales over $5,000,000: {gaps_wo_over5m[0][1]} {gaps_wo_over5m[0][0]*100:.2f}%, then {gaps_wo_over5m[1][1]} {gaps_wo_over5m[1][0]*100:.2f}%")
