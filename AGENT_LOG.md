# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## YYYY-MM-DD: What you worked on

- **Asked:** "Paste your prompt here."
- **Agent produced:** What it made or changed.
- **Checked or changed:** How you checked it, and what you fixed.
```

## 2026-11-10: Median sale price bar chart on index.html

- **Asked:** "Read AGENTS.md and docs/data_description_sheet.md first. Then add a horizontal bar chart of the median sale price for each city above the table on index.html. Keep the table and the $10,000 rule as they are."
- **Agent produced:** `scripts/city_median_sale_price.py`, which computes each city's median sale price from the CSV with sales under $10,000 left out, and writes `data/city_median_sale_price.json`. `index.html` now shows a horizontal bar chart of those medians, with the page's placeholder text replaced.
- **Checked or changed:** The request said to keep an existing table and $10,000 rule, but the repository had neither. The chart was built with the $10,000 rule applied. Medians for the 14 cities listed in the description sheet match it, apart from small differences from the sheet's $1,000 threshold. Rendered at desktop and phone widths; fixed overlapping axis labels and truncated city names on the phone.

## 2026-11-10: City dropdown filter for the chart and table

- **Asked:** "Read AGENTS.md and docs/data_description_sheet.md first. Add a city dropdown filter above the chart on index.html. Include an “All cities” option selected by default, and label each city with its state. When a city is selected, show only that city in both the chart and the table. Selecting “All cities” should restore all cities in their existing order. Keep the current median calculations, the $10,000 exclusion rule, and the missing-price exclusion rule unchanged. Do not modify the original dataset files. Make sure the filter works on desktop and mobile, record this task in AGENT_LOG.md, and open a pull request into main for me to review."
- **Agent produced:** A dropdown above the chart, with "All cities" selected by default and each city labeled "City, ST" (options sorted alphabetically). Choosing a city shows only that city in the chart and in a new table beneath the chart. "All cities" restores the chart in its original highest-first order. The median script, the JSON file and the dataset files are unchanged.
- **Checked or changed:** The request assumed index.html already had a table, but it did not, so the agent added a table that lists the same medians as the chart. Tested in a headless browser at desktop and phone widths: selecting Madison, WI showed one row in the chart and table, "All cities" restored all 18 rows in their original order, no console errors, and no horizontal scroll on the phone.

## 2026-12-14: Q1 and Q2 city price questions on index.html

- **Asked:** "Read AGENTS.md and docs/data_description_sheet.md first. Work in my existing project and keep its GitHub Pages deployment working. In this round, implement only Q1 and Q2, each with a written answer and a chart. Define a city as city plus state. Compute the results from data/college_town_home_sales.csv. For Q1, show the median sale price for every city using prices from $10,000 to $5,000,000 inclusive. For Q2, use all rows, show every city's mean and median, and identify the largest positive gap using (mean - median) / median. Explain the cause using evidence from the data. Report the values and checks you ran so I can verify them. Commit the changes and open a pull request into main."
- **Agent produced:** `scripts/city_price_questions.py`, which reads the CSV and writes `data/city_price_questions.json`. Q1 is the median sale price for each of the 18 cities, using sales from $10,000 to $5,000,000 inclusive (35,371 of 35,442 rows). Q2 is the mean, median and gap for each city, using all 35,442 rows. Athens, GA has the largest gap, 32.8%. `index.html` has two new sections with a written answer and a chart for each, and the answers are filled in from the JSON file. The earlier median chart and table are kept below them, under a heading that says which rule they use.
- **Checked or changed:** Athens's gap is mostly one record: an $81,510,000 sale at 138 Wilkerson St, listed in the file as 121,392 sq ft. Without that sale the gap is 25.0%, and without the four Athens sales over $5,000,000 it is 22.9%. The page says the file cannot show whether that price or size is wrong. Without the sales over $5,000,000, Charlottesville, VA ranks first, so the Q2 ranking depends on the high sales. A second method (SQLite, read-only) gave the same medians, means and gaps for all 18 cities. The page was checked in a headless browser at desktop and phone widths, with no console errors. The five dataset files were not changed.

## 2026-12-14: Q3 to Q7 sections on index.html

- **Asked:** "Start from the latest main branch of my existing college-town home sales website. Read AGENTS.md and docs/data_description_sheet.md first. Implement only Q3–Q7 in this round. Follow the site's existing layout and styling. Add one clearly labeled section per question, each with a written answer and a chart. Q7 must update whenever the visitor selects a different bedroom count. Commit the changes, open a pull request into main, and send me the PR link for review."
- **Agent produced:** `scripts/q3_q7_questions.py`, which writes `data/q3_q7_questions.json`: city mean ranks under both price rules (Q3), campus-area medians for 2024 and 2025 (Q4), median days on market (Q5), tax burden (Q6), and city medians for every bedroom count from 1 to 34 (Q7). `index.html` has five new sections, each with a written answer, a chart and a table. Tables stack on phones. Q7 has a bedroom selector, with an empty state when no city has sales for a count.
- **Checked or changed:** The Q3–Q7 values were recomputed from the SQLite copy and matched. In the browser, Q7 was tested at 2, 3 and 5 bedrooms and at 17 (no sales, empty state). The Q3–Q6 text did not change when the selection changed. A phone layout bug in the stacked tables (cells 8px past the section edge) was fixed.

## 2026-12-14: Q8 to Q10 interactive sections on index.html

- **Asked:** "Start from the latest main branch of my college-town home sales website. Implement only Q8–Q10 in this round, using the site's existing layout and styling. Give each question its own controls, a written answer, and a chart. Update the answer and chart whenever the visitor changes an input. Commit the changes, open a pull request into main, and send me the PR link for review."
- **Agent produced:** `scripts/q8_q10_data.py`, which writes `data/q8_q10_rows.json`: one compact row per sale, keyed by listing_id, with the price, city, days on market, sale month, campus area, bedrooms and miles to campus. The page recomputes Q8 (shortest median days on market for a price range), Q9 (monthly sales for a city and year) and Q10 (distance from campus for a campus area, budget and minimum bedrooms) from these rows when an input changes.
- **Checked or changed:** The results were checked against independent Python calculations from the CSV, at the default inputs and at boundary inputs. Q8 at $300,000 to $300,000 and Q10 at a $250,000 budget include sales priced exactly at the boundary. Q9 counts sales regardless of price. Q9 Newberry, FL in 2023 shows zero in January and February. Inverted ranges, no-match ranges and an empty Q10 selection show messages. At 390px, the number inputs overflowed their boxes and were fixed; the Q10 chart caption was shortened so the median label does not cover it.

## 2026-12-14: Explore section, Data and Methods, and responsive checks

- **Asked:** "Use the latest main branch of my college-town home sales website. Inspect the current site against ten requirements: Explore filters (campus area or city, sale year, bedrooms, sale-price range); a map that selects a location and syncs with the dropdown; a two-handle distance slider with numeric fields; a basement filter (Any, Yes, No, Unknown); a shareable URL; a side-by-side comparison; a sortable results table; responsive layout; light and dark themes; and a Data and Methods section. Keep Q1–Q6 fixed, and keep the Q7–Q10 inputs. Commit, open a pull request into main, and leave it open."
- **Agent produced:** An Explore section in `index.html` with `js/explore.js` and `css/explore.css`. These use one filter state for the controls, the map, the metrics, the chart and the results table, and the state is kept in the URL. `scripts/explore_data.py` writes `data/explore_rows.json`: one row per sale, the median map position for each city and campus area, and blank counts for each field. A Data and Methods section cites the dataset and states the price rule, the days-on-market calculation and the missing-value counts; these numbers are filled in from the data by the page.
- **Checked or changed:**
  - Browser test (42 of 42 passed): map click and keyboard selection sync with the dropdown, chips and Clear; the year filter; Basement Unknown, Yes and No; the distance slider and number fields sync in both directions; a reversed distance shows an error and keeps the last valid results; the slider cannot cross; price boundaries (250,000–250,000 and 300,000–400,000); reversed price error; a zero-match case (Athens, 31 bedrooms) shows N/A; the comparison zero-match note; a copied URL restores the same state in a fresh tab; an invalid URL shows a notice and falls back to defaults; the theme toggle cycles and persists; Q1–Q6 text does not change after Explore changes; Q7, Q8, Q9 and Q10 respond to their own inputs. No console or page errors.
  - Python references: Champaign, IL with Basement No, 587 sales at $190,000; Champaign, IL in 2025 at 0.5–4 miles with Basement Unknown, 82 sales at $155,000; UIUC all valid, 3,663 sales at $245,000. The page matched.
  - Data and Methods values rendered: 35,442 rows; missing list_date 6,180, contract_date 6,528, sale_date 6, has_basement 14,226, tax_annual_amount 597.
  - Layout at 390, 768 and 1100 px, in light and dark: no page-level horizontal scroll. The Explore section overflowed by 8px at 390px because the results table and map were not border-box; fixed. Q2 Gap column stays inside its section at every width.
  - Dark mode: computed colours check out (page #0d0d0d, text #f0efec). The phone screenshot file is dark.
- **Not run:** Real phone or tablet hardware. A visual review of focus outlines and tooltips in dark mode. The map uses the median latitude and longitude of each city's sales, not verified landmark coordinates.

## 2026-12-14: Insights section

- **Asked:** Add an "Insights" section with a nav link, and two subsections of 150–300 words of prose each. P1 covers how extreme sale prices from the data sheet's "Five things that will bite you" change Q3's city means and ranks, with a small table and a link to the sheet. P2 is a first-person reflection on working with a coding agent, comparing it with a pandas or SQL notebook check. Report word counts and the table values, then commit and open a PR into main.
- **Agent produced:** `index.html` only: an Insights section with a navigation link, two subsections, and a three-city table (Athens, Madison, State College) from Q3's values.
- **Checked:**
  - Word counts of rendered prose, excluding the table and captions: P1 282, P2 281.
  - Table values match `data/q3_q7_questions.json` and an independent recomputation from the CSV: Athens $491,377 (9) to $455,639 (11), 2 down; Madison $477,144 (10) to $477,144 (9), 1 up; State College $473,504 (11) to $474,550 (10), 1 up.
  - Athens's rank change comes from one record: removing only the $81,510,000 sale moves it from 9th to 11th, the same as the full rule.
  - State College's rise comes from Athens falling below it. Its own mean changes by $1,046, from removing three sales of $500 and $5,000.
  - Navigation link jumps to the section. No page or section overflow at 390 or 1100 px. The table stacks on phones.
- **Not done:** P2 describes a notebook workflow as a method, not as work the author did.

## 2026-12-14: Explore map filter, state outlines and labels

- **Asked:** "The live GitHub Pages site still has no visible interactive map in Explore. Focus only on the Map Filter. Identify whether the map was omitted, never initialized, or failed to load on GitHub Pages, and fix it. Clicking a marker selects that location; the dropdown and marker stay in sync; Clear resets both; the location stays in the URL. Check desktop and phone widths in both themes under the repository subpath."
- **Diagnosis:** The map was not missing or failing to load. The latest Pages deploy (d8a3ef6) succeeded, and under the repository subpath the page loaded `data/explore_rows.json` with no failed requests, drew 18 markers, and had no console errors. The map was too bare to read as a map, though: the markers sat on a blank box with no state outline, and only the selected marker had a name. A visitor could see dots with no geography.
- **Agent produced:**
  - `scripts/map_outline.js` writes `data/us_outline.json`, the lower-48 state outlines drawn in the map's own projection. It uses the public-domain `us-atlas` boundaries, which are not in the repository; only the generated file is committed.
  - Every marker now has its name (city and state, or campus area) beside it. Labels try four positions and take the first that does not overlap an earlier label; they are sized from the map's rendered width so they stay about 12px on screen.
  - The map redraws on window resize.
- **Checked:**
  - Under `/campustown-home-sales-site/`: 49 state outlines and 18 markers with names at 390 and 1100 px, in light and dark, with no console errors or failed requests.
  - Clicking Champaign, IL's visible ring: the metric went from 35,371 (before) to 2,285 (after selection, $240,000 median, dropdown showing Champaign, IL, marker outlined, URL `loc=Champaign, IL`). Clear returned it to 35,371, with the dropdown and marker reset.
  - Choosing Athens, GA in the dropdown outlines its marker and bolds its label.
  - The full Explore test (42 of 42) passes under the subpath.
  - No page-level or section-level horizontal overflow at 390, 768 or 1100 px. No labels outside the map.
- **Not done or limited:**
  - Campus-level markers use the median position of each campus's sales, not landmark coordinates. The data sheet names the landmarks but gives no coordinates, and I could not verify them from this session.
  - Champaign, IL is partly covered by Savoy, IL's marker. Only its outer ring is clickable; the chips and dropdown reach it fully.
  - Dense clusters still have overlapping labels on phones (Champaign, Savoy and West Lafayette; Chapel Hill, Pittsboro and Carrboro).
  - The live site was not reachable from this session, so the live check is from the deployed commit and a subpath test, not a live browser visit.

## 2026-12-14: Design Round 1 (typography, layout, navigation)

- **Asked:** Source Sans 3 typography and a clear hierarchy; a dark ink, warm off-white and teal palette with dark-mode equivalents, defined as shared tokens; page title and heading "College-Town Home Sales"; direct navigation to Explore, Q1–Q10, Insights and Data and Methods; a short intro with only verified scope; standard section widths and spacing; each answer above its chart; no change to content, calculations or interactions. Check desktop and phone in both themes. Separate PR.
- **Agent produced:**
  - `css/design.css`: self-hosted Source Sans 3 (weights 400, 600, 700) from `fonts/`, with its OFL licence; palette tokens for light and dark; type scale; one 58rem column; section spacing; sticky navigation.
  - `index.html`: title and heading changed; intro uses the sheet's scope (35,442 sales, 11 campuses, 18 cities and towns, 11 states); design stylesheet loaded after the inline styles.
- **Checked:**
  - Computed styles: Source Sans 3 loads; h1 36px bold on desktop, 28px on phone; body and answer colours change with the theme.
  - Palette in both themes: chart bars take the teal token in light (#0f6e6a) and dark (#4cb9b0).
  - WCAG contrast: light ink 14.8:1, ink-2 7.4:1, ink-3 4.7:1, teal 5.7:1; dark ink 15.2:1, ink-2 9.7:1, ink-3 6.2:1, teal 7.5:1.
  - Navigation: all six targets land below the sticky bar; no page or nav overflow at 390 or 1100 px, in either theme.
  - Explore test: 42 of 42 pass.
- **Not done:** Q1–Q10 calculations and interactions were not changed, so Q-specific tests were not rerun beyond the Explore test. No live-site check: this session cannot reach the live site.

## 2026-12-14: Design Round 2 (chart readability and emphasis)

- **Asked:** Polish the Q1–Q10 charts with the shared palette and type; descriptive titles and axis labels with units; a consistent format; a themed tooltip; readable labels at phone width. Highlight the winning answer in the accent colour and mute the rest, including ties; update Q7 and Q8 highlights when an input changes. Add a zero line to Q4's percentage change. Keep all values, rules and interactions. Check for clipped or overlapping labels. Separate PR.
- **Agent produced:**
  - Winner emphasis: teal marks the answer (every tie included) and the other bars are the muted ink-3 token. Q1 (top median), Q4 percentage change (largest increase), Q5 (fastest and slowest), Q6 (highest and lowest burden), Q7 and Q8 (ties, updated with their inputs), and Q9 (months with the most sales). Q2, Q3 and Q10 keep one colour.
  - Q4 percentage-change chart added, with a zero line. It is drawn with the same method as Q3's diverging chart. The existing Q4 median chart is unchanged.
  - Axis titles with units on every chart. Q9 and Q10 captions are more descriptive.
  - Tooltips: `js/chart-tooltips.js` moves each mark's title text into a palette-styled tooltip, so the browser's plain tooltip no longer appears. Text is unchanged.
  - Desktop name column widened to 13.5rem, and long campus names wrap instead of being cut off.
- **Checked:**
  - Against `main`, the answers, tables, controls and all existing chart rows are identical. The only added rows are the 11 Q4 percentage rows.
  - Highlights: Q1 Davis, CA; Q4 largest increase, UIUC; Q5 fastest tie (four areas at 7 days) and Georgia (slowest); Q6 UIUC and Purdue; Q7 Champaign, IL with 3 bedrooms, then Urbana, IL with 2 bedrooms; Q8 five tied cities at 7 days, then Urbana, IL for $300,000 to $300,000; Q9 June (86 sales).
  - Tooltip: Davis, CA shows "median $889,000 from 941 sales" and disappears when the pointer leaves.
  - Clipping and overlap check at 390 and 1100 px, light and dark: no truncated or overlapping labels.
  - Explore test: 42 of 42 pass.
- **Not done or limited:**
  - Q6 keeps two decimals. One decimal would change displayed values.
  - Tick labels use short forms ($500K) while medians use full dollars ($500,000). Both are the same unit.
  - The live site was not checked from this session.

## 2026-12-14: Design Round 3 (interaction details, accessibility, polish)

- **Asked:** One consistent style for dropdowns, number fields, sliders, buttons and the theme toggle, with hover and focus states; SVG sort icons that show the active column and direction and expose the sort state; a clear selected marker and active-location banner; marker click and Clear verified; a loading message, a friendly empty state with a reset, standardised wording, and a phone check of the Q2 Gap column and the Explore table. Separate PR.
- **Agent produced:**
  - `css/design.css` is now loaded last, so its control rules apply over the Explore styles. It sets one control set (height, border, radius, hover and focus), the teal focus ring, and chip, sort, map and banner styles.
  - Selected map markers are teal and the others are muted grey, matching the chart highlights.
  - An "active location" banner with "Show all locations" appears when a location is selected.
  - A friendly empty state with "Reset all filters" appears when no sales match. Reset keeps the sort order and comparison choices.
  - Sort icons are SVG triangles instead of text arrows. `aria-sort` and the screen-reader text were already in place.
  - The map caption now says the selected location is shown in teal, not outlined.
- **Checked:**
  - Marker click: the first marker (Gainesville, FL) shows 5,467 sales and one table row; the banner appears and the marker turns teal.
  - Clear: back to 35,371 sales and 18 rows, banner hidden.
  - Empty state: a price range of $4,000,000 to $4,100,000 in Newberry, FL in 2025 shows 0 sales and the empty state; Reset restores 35,371 sales.
  - Sort: clicking the price header sets `aria-sort` to descending and shows the SVG icon.
  - Layout at 390, 768 and 1100 px, light and dark: no page or table overflow; Q2 Gap values inside the screen; Explore controls not overflowing.
  - Explore test: 42 of 42 pass.
  - Visual check: phone controls and dark-mode map viewed.
- **Not done or limited:**
  - No screen-reader test and no real keyboard-only walkthrough.
  - Template-text audit: the only placeholder-like text is the loading messages, and they are now consistent. No other template text found.
  - The live site was not checked from this session.
