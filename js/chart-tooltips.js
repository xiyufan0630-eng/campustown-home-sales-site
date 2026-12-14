// One tooltip for every chart mark on the page, drawn in the site palette so it matches
// both themes. Each mark keeps its text in a title attribute (or an SVG title element);
// this script moves that text into the tooltip, so the browser's plain tooltip does not
// appear on top of it. The text itself is unchanged.
(function () {
  var tip = document.createElement("div");
  tip.id = "chart-tip";
  tip.setAttribute("role", "tooltip");
  tip.setAttribute("aria-hidden", "true");
  document.body.appendChild(tip);

  var CHART_SELECTOR = ".chart, .plot, .explore-chart, .map-svg";

  // The element to read: a chart mark, or a map circle (an SVG group with role button)
  function markFor(node) {
    if (!node || !node.closest) return null;
    var hit = node.closest("[title], [data-tip], g[role=button]");
    return hit && hit.closest(CHART_SELECTOR) ? hit : null;
  }

  // Returns the tooltip text for a mark, moving it out of the native title
  function textFor(hit) {
    var text = hit.getAttribute("data-tip");
    if (text) return text;
    if (hit.hasAttribute("title")) {
      text = hit.getAttribute("title");
      hit.setAttribute("data-tip", text);
      hit.removeAttribute("title");
      return text;
    }
    var svgTitle = hit.querySelector(":scope > title");
    if (svgTitle) {
      text = svgTitle.textContent;
      hit.setAttribute("data-tip", text);
      svgTitle.remove();
      return text;
    }
    return null;
  }

  var current = null;

  function place(x, y) {
    var pad = 14;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var left = x + pad, top = y + pad;
    if (left + w > window.innerWidth - 8) left = x - w - pad;
    if (top + h > window.innerHeight - 8) top = y - h - pad;
    tip.style.left = Math.max(8, left) + "px";
    tip.style.top = Math.max(8, top) + "px";
  }

  function show(hit, text, e) {
    current = hit;
    tip.textContent = text;
    tip.classList.add("show");
    tip.setAttribute("aria-hidden", "false");
    place(e.clientX, e.clientY);
  }

  function hide() {
    current = null;
    tip.classList.remove("show");
    tip.setAttribute("aria-hidden", "true");
  }

  document.addEventListener("mouseover", function (e) {
    var hit = markFor(e.target);
    if (!hit) { if (current) hide(); return; }
    if (hit === current) return;
    var text = textFor(hit);
    if (!text) { hide(); return; }
    show(hit, text, e);
  });

  // Also picks up a mark the pointer has moved onto, for example after a scroll
  document.addEventListener("mousemove", function (e) {
    var hit = markFor(e.target);
    if (!hit) { if (current) hide(); return; }
    if (hit !== current) {
      var text = textFor(hit);
      if (text) { show(hit, text, e); return; }
    }
    if (current) place(e.clientX, e.clientY);
  });

  document.addEventListener("mouseout", function (e) {
    if (current && (!e.relatedTarget || !current.contains(e.relatedTarget))) hide();
  });

  window.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
})();
