// Writes data/us_outline.json: the lower-48 state outlines, drawn in the same
// projection as the Explore map (lon -125..-70 -> x 0..600, lat 50..25 -> y 0..360).
// Source: the public-domain US Census boundaries in the `us-atlas` npm package (states-10m).
// To rerun: npm install us-atlas@3 topojson-client@3 in a folder outside the repo, then
//   NODE_PATH=<that folder>/node_modules node scripts/map_outline.js
// Only the derived outline file is committed.
const fs = require("fs");
const path = require("path");
const topo = require("us-atlas/states-10m.json");
const { feature } = require("topojson-client");

const LON0 = -125, LON1 = -70, LAT0 = 50, LAT1 = 25, W = 600, H = 360;
const x = (lon) => ((lon - LON0) / (LON1 - LON0)) * W;
const y = (lat) => ((LAT0 - lat) / (LAT0 - LAT1)) * H;

function ringPath(ring) {
  return ring.map((pt, i) => (i ? "L" : "M") + x(pt[0]).toFixed(1) + " " + y(pt[1]).toFixed(1)).join("") + "Z";
}
function inView(ring) {
  return ring.some((pt) => pt[0] >= LON0 && pt[0] <= LON1 && pt[1] >= LAT1 && pt[1] <= LAT0);
}

const states = feature(topo, topo.objects.states).features;
const paths = [];
const names = [];
states.forEach((f) => {
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const keep = polys.filter((rings) => inView(rings[0]));
  if (!keep.length) return; // Alaska, Hawaii and territories sit outside the map
  paths.push(keep.map((rings) => rings.map(ringPath).join("")).join(""));
  names.push(f.properties.name);
});

const out = { viewBox: "0 0 " + W + " " + H, states: names, paths };
const dest = path.join(__dirname, "..", "data", "us_outline.json");
fs.writeFileSync(dest, JSON.stringify(out) + "\n");
console.log("wrote", dest, "states:", names.length, "bytes:", fs.statSync(dest).size);
