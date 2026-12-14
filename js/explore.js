/* Explore section: one filter state drives the map, the summary numbers, the chart,
   the sortable results table and the side-by-side comparison. The state is written to
   the page address (URL) on every change, and read back when the page opens.

   Every number is computed here from data/explore_rows.json (written by
   scripts/explore_data.py from data/college_town_home_sales.csv). Q1 to Q10 do not use
   this file or this state. */
(function () {
  "use strict";

  var DATA_URL = "data/explore_rows.json";
  var OUTLINE_URL = "data/us_outline.json";
  var PRICE_MIN = 10000;      // valid-price rule, inclusive
  var PRICE_MAX = 5000000;
  var DIST_MIN = 0;           // distance slider range, miles
  var DIST_MAX = 16;          // the farthest sale is 15.1 miles
  var VIEW_W = 600;           // map projection box
  var VIEW_H = 360;
  var LON_MIN = -125, LON_MAX = -70, LAT_MIN = 25, LAT_MAX = 50;
  var FEATURE_VALUES = ["any", "yes", "no", "unknown"];
  var SORT_KEYS = ["label", "sales", "price", "miles", "dom"];
  var SORT_NAMES = { label: "Location", sales: "Sales", price: "Median sale price",
    miles: "Median miles to campus", dom: "Median days on market" };

  // Row fields (see scripts/explore_data.py)
  var PRICE = 1, CITY = 2, CAMPUS = 3, MONTH = 4, BEDS = 5, MILES = 6, DOM = 7, BASEMENT = 8;

  var DEFAULTS = {
    lt: "city", loc: "", year: "", beds: "", pmin: PRICE_MIN, pmax: PRICE_MAX,
    dmin: DIST_MIN, dmax: DIST_MAX, feat: "basement", fv: "any",
    sort: "sales", dir: "desc",
    cmp: [{ lt: "city", loc: "Champaign, IL" }, { lt: "city", loc: "Athens, GA" }]
  };

  var D = null;          // loaded data
  var ST = null;         // current filter state
  var notices = [];      // messages about the URL the page was opened with

  // ---------- formatting and statistics ----------
  function num(n) { return Math.round(n).toLocaleString("en-US"); }
  function money(n) { return n === null ? "N/A" : "$" + Math.round(n).toLocaleString("en-US"); }
  function miles(n) { return n === null ? "N/A" : Number(n.toFixed(2)) + (n === 1 ? " mile" : " miles"); }
  function days(n) { return n === null ? "N/A" : (n % 1 ? n.toFixed(1) : String(n)) + " days"; }
  function plural(n, word) { return num(n) + " " + (n === 1 ? word : word + "s"); }
  function parseNum(v) {
    if (v === null || v === undefined) return null;
    var s = String(v).trim();
    if (s === "") return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function median(values) {
    if (!values.length) return null;
    var s = values.slice().sort(function (a, b) { return a - b; });
    var m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function list(names) {
    if (names.length <= 1) return names.join("");
    return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
  }
  function allLabel(lt) { return lt === "city" ? "All cities" : "All campus areas"; }
  function typeWord(lt) { return lt === "city" ? "City" : "Campus area"; }
  function locOf(r, lt) { return lt === "city" ? D.cities[r[CITY]] : D.campuses[r[CAMPUS]]; }
  function fullDistance(st) { return st.dmin <= DIST_MIN && st.dmax >= DIST_MAX; }
  function featureLabel(v) {
    return { any: "Any", yes: "Yes (has a basement)", no: "No (no basement)", unknown: "Unknown (blank in the data)" }[v];
  }
  function distanceText(st) {
    if (fullDistance(st)) return "all distances";
    return st.dmin + " to " + st.dmax + " miles (sales with no recorded distance are left out)";
  }

  // ---------- filtering ----------
  // skipLoc: true leaves out the location filter (used for the map, the comparison and
  // the per-location rows), so every location stays visible while one is selected.
  function matches(r, st, skipLoc) {
    var p = r[PRICE];
    if (p < PRICE_MIN || p > PRICE_MAX) return false;          // valid-price rule, always
    if (p < st.pmin || p > st.pmax) return false;               // Explore price range, inclusive
    if (st.year && (!r[MONTH] || r[MONTH].slice(0, 4) !== st.year)) return false;
    if (st.beds !== "" && r[BEDS] !== Number(st.beds)) return false;
    if (!fullDistance(st)) {
      if (r[MILES] === null) return false;
      if (r[MILES] < st.dmin || r[MILES] > st.dmax) return false;
    }
    if (st.fv === "yes" && r[BASEMENT] !== 1) return false;
    if (st.fv === "no" && r[BASEMENT] !== 0) return false;
    if (st.fv === "unknown" && r[BASEMENT] !== null) return false;
    if (!skipLoc && st.loc && locOf(r, st.lt) !== st.loc) return false;
    return true;
  }

  function summarize(rows) {
    var prices = [], miles = [], doms = [];
    rows.forEach(function (r) {
      prices.push(r[PRICE]);
      if (r[MILES] !== null) miles.push(r[MILES]);
      if (r[DOM] !== null) doms.push(r[DOM]);
    });
    return { sales: rows.length, price: median(prices), miles: median(miles), dom: median(doms) };
  }

  function groupByLocation(rows, lt) {
    var g = {};
    rows.forEach(function (r) {
      var k = locOf(r, lt);
      (g[k] = g[k] || []).push(r);
    });
    return g;
  }

  // ---------- reading and writing the URL ----------
  function note(text) { notices.push(text); }

  function readUrl() {
    var q = new URLSearchParams(window.location.search);
    var st = JSON.parse(JSON.stringify(DEFAULTS));
    var v;

    if (q.has("lt")) {
      v = q.get("lt");
      if (v === "city" || v === "campus") st.lt = v;
      else note("The location type in the link is not recognised, so cities are shown.");
    }
    if (q.has("loc") && q.get("loc") !== "") {
      v = q.get("loc");
      if (D.locations[st.lt].some(function (l) { return l.label === v; })) st.loc = v;
      else note("The location in the link is not in the data, so all locations are shown.");
    }
    if (q.has("y") && q.get("y") !== "") {
      v = q.get("y");
      if (D.years.indexOf(v) !== -1) st.year = v;
      else note("The sale year in the link is not in the data, so all years are shown.");
    }
    if (q.has("b") && q.get("b") !== "") {
      v = q.get("b");
      if (D.bedList.indexOf(Number(v)) !== -1 && /^\d+$/.test(v)) st.beds = v;
      else note("The bedroom count in the link is not valid, so any count is shown.");
    }
    var pmin = parseNum(q.get("pmin")), pmax = parseNum(q.get("pmax"));
    if (q.has("pmin") || q.has("pmax")) {
      if (pmin === null || pmax === null || pmin < 0 || pmax < 0) {
        note("The sale-price bounds in the link were not valid, so the default range is used.");
      } else if (pmin > pmax) {
        note("The sale-price bounds in the link are reversed, so the default range is used.");
      } else { st.pmin = pmin; st.pmax = pmax; }
    }
    var dmin = parseNum(q.get("dmin")), dmax = parseNum(q.get("dmax"));
    if (q.has("dmin") || q.has("dmax")) {
      if (dmin === null || dmax === null || dmin < DIST_MIN || dmax > DIST_MAX) {
        note("The distance bounds in the link were not valid, so the full distance range is used.");
      } else if (dmin > dmax) {
        note("The distance bounds in the link are reversed, so the full distance range is used.");
      } else { st.dmin = dmin; st.dmax = dmax; }
    }
    if (q.has("f") && q.get("f") !== "basement") note("The home feature in the link is not supported, so basement is used.");
    if (q.has("fv")) {
      v = q.get("fv");
      if (FEATURE_VALUES.indexOf(v) !== -1) st.fv = v;
      else note("The basement value in the link is not recognised, so Any is used.");
    }
    if (q.has("sort")) {
      v = q.get("sort");
      if (SORT_KEYS.indexOf(v) !== -1) st.sort = v;
      else note("The sort column in the link is not recognised, so the default sort is used.");
    }
    if (q.has("dir")) {
      v = q.get("dir");
      if (v === "asc" || v === "desc") st.dir = v;
    }
    [0, 1].forEach(function (i) {
      var t = q.get("c" + i + "t"), l = q.get("c" + i + "l");
      if (t === null && l === null) return;
      if ((t === "city" || t === "campus") && l && D.locations[t].some(function (x) { return x.label === l; })) {
        st.cmp[i] = { lt: t, loc: l };
      } else {
        note("A comparison selection in the link is not valid, so the default is used.");
      }
    });
    return st;
  }

  function writeUrl() {
    var p = new URLSearchParams();
    p.set("lt", ST.lt);
    if (ST.loc) p.set("loc", ST.loc);
    if (ST.year) p.set("y", ST.year);
    if (ST.beds !== "") p.set("b", ST.beds);
    p.set("pmin", String(ST.pmin));
    p.set("pmax", String(ST.pmax));
    p.set("dmin", String(ST.dmin));
    p.set("dmax", String(ST.dmax));
    p.set("f", ST.feat);
    p.set("fv", ST.fv);
    p.set("sort", ST.sort);
    p.set("dir", ST.dir);
    p.set("c0t", ST.cmp[0].lt);
    p.set("c0l", ST.cmp[0].loc);
    p.set("c1t", ST.cmp[1].lt);
    p.set("c1l", ST.cmp[1].loc);
    var url = window.location.pathname + "?" + p.toString() + window.location.hash;
    try { window.history.replaceState(null, "", url); } catch (e) { /* ignore: URL stays as it was */ }
  }

  // ---------- controls ----------
  function fillLocationSelect() {
    var sel = document.getElementById("ex-loc");
    sel.textContent = "";
    sel.appendChild(el("option", "", allLabel(ST.lt))).value = "";
    D.locations[ST.lt].forEach(function (l) {
      var o = el("option", "", l.label);
      o.value = l.label;
      sel.appendChild(o);
    });
  }

  function fillCompareSelect(i) {
    var type = document.getElementById("cmp" + i + "-type");
    var loc = document.getElementById("cmp" + i + "-loc");
    loc.textContent = "";
    D.locations[ST.cmp[i].lt].forEach(function (l) {
      var o = el("option", "", l.label);
      o.value = l.label;
      loc.appendChild(o);
    });
    type.value = ST.cmp[i].lt;
    loc.value = ST.cmp[i].loc;
  }

  function syncControls() {
    document.getElementById("ex-type").value = ST.lt;
    document.getElementById("ex-loc").value = ST.loc;
    document.getElementById("ex-year").value = ST.year;
    document.getElementById("ex-beds").value = ST.beds;
    document.getElementById("ex-fv").value = ST.fv;
    document.getElementById("ex-clear").disabled = !ST.loc;
    setIfIdle("ex-pmin", ST.pmin);
    setIfIdle("ex-pmax", ST.pmax);
    document.getElementById("ex-dmin-r").value = ST.dmin;
    document.getElementById("ex-dmax-r").value = ST.dmax;
    setIfIdle("ex-dmin", ST.dmin);
    setIfIdle("ex-dmax", ST.dmax);
    var left = (ST.dmin - DIST_MIN) / (DIST_MAX - DIST_MIN) * 100;
    var right = (DIST_MAX - ST.dmax) / (DIST_MAX - DIST_MIN) * 100;
    var fill = document.getElementById("ex-dist-fill");
    fill.style.left = left.toFixed(2) + "%";
    fill.style.right = right.toFixed(2) + "%";
    for (var i = 0; i < 2; i++) {
      if (document.getElementById("cmp" + i + "-loc").value !== ST.cmp[i].loc ||
          document.getElementById("cmp" + i + "-type").value !== ST.cmp[i].lt) fillCompareSelect(i);
    }
  }

  // Number fields keep what the visitor typed; they are only rewritten when the
  // visitor is not typing in them.
  function setIfIdle(id, value) {
    var input = document.getElementById(id);
    if (document.activeElement === input) return;
    input.value = String(value);
  }

  function showError(id, text) {
    var e = document.getElementById(id);
    if (text) { e.textContent = text; e.hidden = false; } else { e.textContent = ""; e.hidden = true; }
  }

  function validatePrice() {
    var a = parseNum(document.getElementById("ex-pmin").value);
    var b = parseNum(document.getElementById("ex-pmax").value);
    if (a === null || b === null || a < 0 || b < 0) {
      showError("ex-price-error", "Enter both sale prices as numbers of $0 or more. Results still show the last valid range.");
      return;
    }
    if (a > b) {
      showError("ex-price-error", "The minimum sale price is above the maximum. Results still show the last valid range.");
      return;
    }
    showError("ex-price-error", "");
    ST.pmin = a;
    ST.pmax = b;
    renderAll();
  }

  function validateDistance() {
    var a = parseNum(document.getElementById("ex-dmin").value);
    var b = parseNum(document.getElementById("ex-dmax").value);
    if (a === null || b === null || a < DIST_MIN || b > DIST_MAX || a < DIST_MIN || b < DIST_MIN || a > DIST_MAX || b > DIST_MAX) {
      showError("ex-dist-error", "Enter distances from 0 to 16 miles. Results still show the last valid range.");
      return;
    }
    if (a > b) {
      showError("ex-dist-error", "The minimum distance is above the maximum. Results still show the last valid range.");
      return;
    }
    showError("ex-dist-error", "");
    ST.dmin = a;
    ST.dmax = b;
    renderAll();
  }

  function distanceSliderMoved(which) {
    var r1 = document.getElementById("ex-dmin-r");
    var r2 = document.getElementById("ex-dmax-r");
    var lo = Number(r1.value), hi = Number(r2.value);
    if (lo > hi) {                       // the two handles cannot cross
      if (which === "min") { lo = hi; r1.value = String(lo); } else { hi = lo; r2.value = String(hi); }
    }
    ST.dmin = lo;
    ST.dmax = hi;
    showError("ex-dist-error", "");
    // A slider move always rewrites the number fields, even if one of them still has focus
    document.getElementById("ex-dmin").value = String(lo);
    document.getElementById("ex-dmax").value = String(hi);
    renderAll();
  }

  // ---------- metrics ----------
  function renderMetrics(shown) {
    var s = summarize(shown);
    document.getElementById("ex-m-loc").textContent = ST.loc || allLabel(ST.lt);
    document.getElementById("ex-m-price").textContent = money(s.price);
    document.getElementById("ex-m-sales").textContent = num(s.sales);
    document.getElementById("ex-m-sales-note").textContent =
      s.sales === 0 ? "No sales match the current filters." :
      "Median distance " + miles(s.miles) + " · median days on market " + days(s.dom);
  }

  // ---------- map ----------
  function project(lat, lon) {
    return {
      x: (lon - LON_MIN) / (LON_MAX - LON_MIN) * VIEW_W,
      y: (LAT_MAX - lat) / (LAT_MAX - LAT_MIN) * VIEW_H
    };
  }

  // State outlines, drawn behind the markers (written by scripts/map_outline.js)
  function drawOutline(outline) {
    var g = document.getElementById("ex-map-states");
    if (!g || !outline || !outline.paths) return;
    g.textContent = "";
    outline.paths.forEach(function (d) {
      var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", d);
      p.setAttribute("class", "map-land");
      g.appendChild(p);
    });
  }

  function renderMap(groups, base) {
    var svg = document.getElementById("ex-map-dots");
    svg.textContent = "";
    var locs = D.locations[ST.lt];
    var maxCount = 1;
    locs.forEach(function (l) { maxCount = Math.max(maxCount, (groups[l.label] || []).length); });
    // Draw the largest circles first, so smaller nearby circles stay clickable on top
    var drawOrder = locs.slice().sort(function (x, y) {
      return (groups[y.label] || []).length - (groups[x.label] || []).length;
    });
    var placedBoxes = [];
    // Labels aim for about 12px on screen, whatever the map's width
    var svgPx = document.getElementById("ex-map").getBoundingClientRect().width || 600;
    var baseFs = Math.min(20, Math.max(11, Math.round(12 * 600 / svgPx)));
    drawOrder.forEach(function (l) {
      var count = (groups[l.label] || []).length;
      var p = project(l.lat, l.lon);
      var radius = count ? 5 + Math.sqrt(count / maxCount) * 11 : 5;
      var selected = ST.loc === l.label;
      var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("role", "button");
      g.setAttribute("tabindex", "0");
      g.setAttribute("aria-pressed", selected ? "true" : "false");
      g.setAttribute("aria-label", l.label + ": " + plural(count, "matching sale") +
        ", median " + money(summarize(groups[l.label] || []).price) + ". Press Enter to select.");
      var c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", p.x.toFixed(1));
      c.setAttribute("cy", p.y.toFixed(1));
      c.setAttribute("r", radius.toFixed(1));
      c.setAttribute("class", "map-dot" + (selected ? " selected" : "") + (count === 0 ? " none" : ""));
      var title = document.createElementNS("http://www.w3.org/2000/svg", "title");
      title.textContent = l.label + ": " + plural(count, "matching sale") + ", median " + money(summarize(groups[l.label] || []).price);
      g.appendChild(title);
      g.appendChild(c);
      // Every marker carries its name. Try four positions around the circle and
      // take the first one that does not overlap a label already placed.
      var fs = selected ? baseFs + 1 : baseFs;
      var text = l.label;
      var w = text.length * fs * 0.56;
      var h = fs;
      var cands = [
        { x: p.x + radius + 5, y: p.y + fs * 0.35, anchor: "start" },
        { x: p.x - radius - 5, y: p.y + fs * 0.35, anchor: "end" },
        { x: p.x, y: p.y - radius - 4, anchor: "middle" },
        { x: p.x, y: p.y + radius + fs, anchor: "middle" }
      ];
      var pick = null, fallback = null;
      for (var k = 0; k < cands.length; k++) {
        var c = cands[k];
        var bx0 = c.anchor === "start" ? c.x : c.anchor === "end" ? c.x - w : c.x - w / 2;
        var box = { x0: bx0, x1: bx0 + w, y0: c.y - h * 0.8, y1: c.y + h * 0.2 };
        var inside = box.x0 >= 0 && box.x1 <= 600 && box.y0 >= 0 && box.y1 <= 360;
        if (!inside) continue;
        if (!fallback) fallback = c;
        var clash = placedBoxes.some(function (q) {
          return box.x0 < q.x1 && q.x0 < box.x1 && box.y0 < q.y1 && q.y0 < box.y1;
        });
        if (!clash) { pick = c; placedBoxes.push(box); break; }
      }
      // No free spot: use the first spot that fits inside the map, else pin it to the edge
      if (!pick) pick = fallback || { x: 596, y: p.y + fs * 0.35, anchor: "end" };
      var t = document.createElementNS("http://www.w3.org/2000/svg", "text");
      t.setAttribute("x", pick.x.toFixed(1));
      t.setAttribute("y", pick.y.toFixed(1));
      t.setAttribute("text-anchor", pick.anchor);
      t.setAttribute("class", "map-name" + (selected ? " selected" : ""));
      t.setAttribute("font-size", String(fs));
      t.textContent = text;
      g.appendChild(t);
      var choose = function () { selectLocation(l.label); };
      g.addEventListener("click", choose);
      g.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); }
      });
      svg.appendChild(g);
    });
    var chips = document.getElementById("ex-chips");
    chips.textContent = "";
    locs.forEach(function (l) {
      var count = (groups[l.label] || []).length;
      var chip = el("button", "chip");
      chip.type = "button";
      chip.setAttribute("aria-pressed", ST.loc === l.label ? "true" : "false");
      chip.appendChild(document.createTextNode(l.label + " "));
      chip.appendChild(el("span", "chip-count", "(" + num(count) + ")"));
      chip.title = l.label + ": " + plural(count, "matching sale");
      chip.addEventListener("click", function () { selectLocation(l.label); });
      chips.appendChild(chip);
    });
    document.getElementById("ex-map-caption").textContent =
      "Showing " + locs.length + " " + (ST.lt === "city" ? "cities" : "campus areas") +
      ". Circle size shows the number of matching sales; the selected location is shown in teal. Nearby locations, such as Champaign and Urbana, overlap, so the list and the dropdown are the easiest way to choose them.";
  }

  function selectLocation(label) {
    ST.loc = label;
    renderAll();
  }

  // ---------- bar chart of median price for the shown locations ----------
  function renderChart(rows) {
    var chart = document.getElementById("ex-chart");
    chart.textContent = "";
    var withSales = rows.filter(function (r) { return r.price !== null; });
    var maxPrice = Math.max.apply(null, [0].concat(withSales.map(function (r) { return r.price; })));
    var axisMax = Math.max(250000, Math.ceil(maxPrice / 250000) * 250000);
    var sorted = withSales.slice().sort(function (a, b) { return b.price - a.price || (a.label < b.label ? -1 : 1); })
      .concat(rows.filter(function (r) { return r.price === null; }));
    sorted.forEach(function (r) {
      var li = el("li", "row" + (r.label === ST.loc ? " top" : "") + (r.price === null ? " empty-row" : ""));
      li.title = r.label + ": " + plural(r.sales, "matching sale") + ", median " + money(r.price);
      li.appendChild(el("span", "name", r.label));
      var track = el("div", "track");
      if (r.price !== null) {
        var bar = el("div", "bar");
        bar.style.width = (r.price / axisMax * 100).toFixed(2) + "%";
        track.appendChild(bar);
      }
      li.appendChild(track);
      var value = el("span", "value", money(r.price));
      value.appendChild(el("small", "", plural(r.sales, "sale")));
      li.appendChild(value);
      chart.appendChild(li);
    });
    var axis = document.getElementById("ex-axis");
    axis.textContent = "";
    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var s = el("span", "", f === 1 ? "$" + num(axisMax / 1000) + "K" : "$" + num(axisMax * f / 1000) + "K");
      s.style.left = (f * 100) + "%";
      axis.appendChild(s);
    });
    document.getElementById("ex-chart-caption").textContent =
      "Median sale price for " + (ST.loc ? ST.loc : "each " + (ST.lt === "city" ? "city" : "campus area")) +
      " under the current filters.";
  }

  // ---------- sortable results table ----------
  function sortValue(row, key) {
    if (key === "label") return row.label;
    if (key === "sales") return row.sales;
    if (key === "price") return row.price;
    if (key === "miles") return row.miles;
    if (key === "dom") return row.dom;
    return null;
  }

  function sortRows(rows) {
    var dir = ST.dir === "asc" ? 1 : -1;
    var key = ST.sort;
    return rows.slice().sort(function (a, b) {
      var va = sortValue(a, key), vb = sortValue(b, key);
      // N/A values always go last, whichever direction is chosen
      if (va === null && vb === null) return a.label < b.label ? -1 : 1;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (va !== vb) return (va < vb ? -1 : 1) * dir;
      return a.label < b.label ? -1 : 1;
    });
  }

  function renderTable(rows) {
    var body = document.getElementById("ex-table-body");
    body.textContent = "";
    sortRows(rows).forEach(function (r) {
      var tr = el("tr", r.label === ST.loc ? "selected" : "");
      var cells = [
        ["Location", r.label, false],
        ["Sales", num(r.sales), true],
        ["Median sale price", money(r.price), true],
        ["Median miles to campus", miles(r.miles), true],
        ["Median days on market", days(r.dom), true]
      ];
      cells.forEach(function (c, i) {
        var td = el("td", c[2] ? "num" : "", c[1]);
        td.setAttribute("data-label", c[0]);
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    if (!rows.length) {
      var tr = el("tr");
      var td = el("td", "", "No locations to show.");
      td.colSpan = 5;
      tr.appendChild(td);
      body.appendChild(tr);
    }
    // header indicators
    SORT_KEYS.forEach(function (key) {
      var th = document.getElementById("ex-th-" + key);
      var btn = th.querySelector("button");
      var active = ST.sort === key;
      th.setAttribute("aria-sort", active ? (ST.dir === "asc" ? "ascending" : "descending") : "none");
      var icon = btn.querySelector(".sort-icon");
      icon.innerHTML = active ? (ST.dir === "asc" ? SORT_ICON.asc : SORT_ICON.desc) : SORT_ICON.none;
      icon.setAttribute("aria-hidden", "true");
      var hidden = btn.querySelector(".visually-hidden");
      hidden.textContent = " sorted " + (active ? (ST.dir === "asc" ? "ascending" : "descending") : "not sorted");
    });
    document.getElementById("ex-sort-note").textContent =
      "Sorted by " + SORT_NAMES[ST.sort] + ", " + (ST.dir === "asc" ? "ascending" : "descending") +
      ". Locations with no matching sales show N/A and always sort last.";
  }

  function onSortClick(key) {
    if (ST.sort === key) {
      ST.dir = ST.dir === "asc" ? "desc" : "asc";
    } else {
      ST.sort = key;
      ST.dir = key === "label" ? "asc" : "desc";
    }
    renderAll();
  }

  // ---------- comparison ----------
  function renderCompare(base) {
    var applies = [
      "Sale year: " + (ST.year || "all years"),
      "Bedrooms: " + (ST.beds === "" ? "any" : ST.beds),
      "Sale price: " + money(ST.pmin) + " to " + money(ST.pmax) + ", within the valid-price rule",
      "Distance: " + distanceText(ST),
      "Basement: " + featureLabel(ST.fv)
    ];
    document.getElementById("cmp-applies").textContent =
      "Filters from Explore that apply to both areas: " + applies.join("; ") +
      ". The location filter does not apply here, because each card picks its own area.";

    [0, 1].forEach(function (i) {
      var c = ST.cmp[i];
      var rows = base.filter(function (r) { return locOf(r, c.lt) === c.loc; });
      var s = summarize(rows);
      document.getElementById("cmp" + i + "-sales").textContent = num(s.sales);
      document.getElementById("cmp" + i + "-price").textContent = money(s.price);
      document.getElementById("cmp" + i + "-title").textContent = typeWord(c.lt) + ": " + c.loc;
      var note = document.getElementById("cmp" + i + "-note");
      note.textContent = s.sales === 0
        ? "No sales match these filters for " + c.loc + ". Its median is N/A."
        : "";
      note.hidden = s.sales !== 0;
    });
  }

  // ---------- one render for everything ----------
  // Sort indicators: fixed SVG shapes, so no data is inserted as markup
  var SORT_ICON = {
    none: '<svg viewBox="0 0 12 14" width="12" height="14" focusable="false"><path d="M6 1 L10.5 6 H1.5 Z M6 13 L1.5 8 H10.5 Z" fill="currentColor"/></svg>',
    asc: '<svg viewBox="0 0 12 14" width="12" height="14" focusable="false"><path d="M6 2 L11 9 H1 Z" fill="currentColor"/></svg>',
    desc: '<svg viewBox="0 0 12 14" width="12" height="14" focusable="false"><path d="M6 12 L11 5 H1 Z" fill="currentColor"/></svg>'
  };

  function renderAll() {
    var base = D.rows.filter(function (r) { return matches(r, ST, true); });
    var shown = ST.loc ? base.filter(function (r) { return locOf(r, ST.lt) === ST.loc; }) : base;
    var groups = groupByLocation(base, ST.lt);

    var perLocation = D.locations[ST.lt].map(function (l) {
      var s = summarize(groups[l.label] || []);
      return { label: l.label, sales: s.sales, price: s.price, miles: s.miles, dom: s.dom };
    });
    var visibleRows = ST.loc ? perLocation.filter(function (r) { return r.label === ST.loc; }) : perLocation;

    writeUrl();
    syncControls();
    // Friendly empty state, and a banner that names the location being shown
    var matchCount = summarize(shown).sales;
    document.getElementById("ex-empty").hidden = matchCount !== 0;
    var banner = document.getElementById("ex-active");
    banner.hidden = !ST.loc;
    document.getElementById("ex-active-name").textContent = ST.loc;
    renderMetrics(shown);
    renderMap(groups, base);
    renderChart(visibleRows);
    renderTable(visibleRows);
    renderCompare(base);
  }

  // ---------- theme ----------
  var THEMES = ["auto", "light", "dark"];
  var THEME_LABEL = { auto: "Automatic", light: "Light", dark: "Dark" };
  function applyTheme(t) {
    var root = document.documentElement;
    if (t === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", t);
    var btn = document.getElementById("theme-toggle");
    btn.textContent = "Theme: " + THEME_LABEL[t];
    btn.setAttribute("aria-label", "Color theme: " + THEME_LABEL[t] + ". Select to change.");
  }
  function currentTheme() {
    var t = null;
    try { t = window.localStorage.getItem("theme"); } catch (e) { /* storage blocked */ }
    return THEMES.indexOf(t) !== -1 ? t : "auto";
  }
  function wireTheme() {
    var t = currentTheme();
    applyTheme(t);
    document.getElementById("theme-toggle").addEventListener("click", function () {
      var next = THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length];
      try { window.localStorage.setItem("theme", next); } catch (e) { /* storage blocked */ }
      applyTheme(next);
    });
  }

  // ---------- startup ----------
  function populateStatic() {
    var year = document.getElementById("ex-year");
    year.textContent = "";
    year.appendChild(el("option", "", "All years")).value = "";
    D.years.forEach(function (y) {
      var o = el("option", "", y);
      o.value = y;
      year.appendChild(o);
    });

    var beds = document.getElementById("ex-beds");
    beds.textContent = "";
    beds.appendChild(el("option", "", "Any bedroom count")).value = "";
    D.bedList.forEach(function (b) {
      var o = el("option", "", String(b) + (b === 1 ? " bedroom" : " bedrooms"));
      o.value = String(b);
      beds.appendChild(o);
    });
  }

  function wireControls() {
    document.getElementById("ex-type").addEventListener("change", function (e) {
      ST.lt = e.target.value;
      ST.loc = "";
      fillLocationSelect();
      renderAll();
    });
    document.getElementById("ex-loc").addEventListener("change", function (e) {
      ST.loc = e.target.value;
      renderAll();
    });
    document.getElementById("ex-clear").addEventListener("click", function () {
      ST.loc = "";
      renderAll();
      document.getElementById("ex-loc").focus();
    });
    document.getElementById("ex-active-clear").addEventListener("click", function () {
      ST.loc = "";
      renderAll();
      document.getElementById("ex-loc").focus();
    });
    // Reset every filter to the defaults. Sort order and the comparison choices are kept.
    document.getElementById("ex-reset").addEventListener("click", function () {
      var keep = { sort: ST.sort, dir: ST.dir, cmp: ST.cmp };
      ST = JSON.parse(JSON.stringify(DEFAULTS));
      ST.sort = keep.sort; ST.dir = keep.dir; ST.cmp = keep.cmp;
      document.getElementById("ex-price-error").textContent = "";
      document.getElementById("ex-dist-error").textContent = "";
      renderAll();
      document.getElementById("ex-year").focus();
    });
    document.getElementById("ex-year").addEventListener("change", function (e) { ST.year = e.target.value; renderAll(); });
    document.getElementById("ex-beds").addEventListener("change", function (e) { ST.beds = e.target.value; renderAll(); });
    document.getElementById("ex-fv").addEventListener("change", function (e) { ST.fv = e.target.value; renderAll(); });

    ["ex-pmin", "ex-pmax"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", validatePrice);
    });
    ["ex-dmin", "ex-dmax"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", validateDistance);
    });
    document.getElementById("ex-dmin-r").addEventListener("input", function () { distanceSliderMoved("min"); });
    document.getElementById("ex-dmax-r").addEventListener("input", function () { distanceSliderMoved("max"); });

    SORT_KEYS.forEach(function (key) {
      document.getElementById("ex-th-" + key).querySelector("button").addEventListener("click", function () {
        onSortClick(key);
      });
    });

    [0, 1].forEach(function (i) {
      document.getElementById("cmp" + i + "-type").addEventListener("change", function (e) {
        ST.cmp[i] = { lt: e.target.value, loc: D.locations[e.target.value][0].label };
        fillCompareSelect(i);
        renderAll();
      });
      document.getElementById("cmp" + i + "-loc").addEventListener("change", function (e) {
        ST.cmp[i] = { lt: ST.cmp[i].lt, loc: e.target.value };
        renderAll();
      });
    });
  }

  function showNotices() {
    var box = document.getElementById("ex-notice");
    box.textContent = notices.join(" ");
    box.hidden = notices.length === 0;
  }

  function start(data) {
    D = data;
    D.years = [];
    D.bedList = [];
    var years = {}, beds = {};
    D.rows.forEach(function (r) {
      if (r[MONTH]) years[r[MONTH].slice(0, 4)] = true;
      beds[r[BEDS]] = true;
    });
    D.years = Object.keys(years).sort();
    D.bedList = Object.keys(beds).map(Number).sort(function (a, b) { return a - b; });

    document.querySelectorAll("[data-total]").forEach(function (e) { e.textContent = num(D.rows_in_file); });
    document.querySelectorAll("[data-missing]").forEach(function (e) {
      e.textContent = num(D.missing[e.getAttribute("data-missing")]);
    });
    populateStatic();
    ST = readUrl();
    fillLocationSelect();
    fillCompareSelect(0);
    fillCompareSelect(1);
    showNotices();
    wireControls();
    wireTheme();
    renderAll();
    document.getElementById("ex-status").remove();
  }

  var outlineReq = fetch(OUTLINE_URL)
    .then(function (r) { return r.ok ? r.json() : null; })
    .catch(function () { return null; });

  fetch(DATA_URL)
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (data) {
      // Redraw when the map changes width (rotating a phone, resizing the window)
      var resizeTimer = null;
      window.addEventListener("resize", function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(renderAll, 150);
      });
      return outlineReq.then(function (outline) {
        drawOutline(outline);
        start(data);
      });
    })
    .catch(function (err) {
      console.error(err);
      var s = document.getElementById("ex-status");
      if (s) s.textContent = "The Explore data could not be loaded.";
      applyTheme(currentTheme());
    });

  // Theme wiring also works when the data fails to load
  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("theme-toggle");
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = "1";
      applyTheme(currentTheme());
    }
  });
})();
