const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

function read(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

test("static entrypoint wires the app, data, core logic and essential UI regions", () => {
  const html = read("index.html");
  assert.match(html, /data\/cards\.js/);
  assert.match(html, /js\/core\.js/);
  assert.match(html, /js\/app\.js/);
  assert.match(html, /id="cardHost"/);
  assert.match(html, /id="statsGrid"/);
  assert.match(html, /id="customDialog"/);
  assert.match(html, /id="importFile"/);
});

test("stylesheet includes responsive, flip-card and touch-friendly layout rules", () => {
  const css = read("css/style.css");
  assert.match(css, /\.flashcard\.is-flipped/);
  assert.match(css, /@media \(max-width: 720px\)/);
  assert.match(css, /touch-action: pan-y/);
  assert.match(css, /border-radius: 8px/);
});

test("stylesheet uses a single-screen shell with local scrolling regions", () => {
  const css = read("css/style.css");
  assert.match(css, /body\s*\{[\s\S]*height:\s*100vh;[\s\S]*overflow:\s*hidden;/);
  assert.match(css, /\.app-shell\s*\{[\s\S]*height:\s*100vh;[\s\S]*display:\s*flex;[\s\S]*flex-direction:\s*column;[\s\S]*overflow:\s*hidden;/);
  assert.match(css, /\.layout\s*\{[\s\S]*flex:\s*1 1 auto;[\s\S]*min-height:\s*0;[\s\S]*overflow:\s*hidden;/);
  assert.match(css, /\.side-panel\s*\{[\s\S]*overflow-y:\s*auto;/);
  assert.match(css, /\.card-face\s*\{[\s\S]*overflow-y:\s*auto;/);
});

test("topic progress list is fully expanded without its own scrollbar", () => {
  const css = read("css/style.css");
  const match = css.match(/\.topic-progress\s*\{([\s\S]*?)\n\}/);
  assert.ok(match, "topic progress style block should exist");
  assert.doesNotMatch(match[1], /max-height/);
  assert.doesNotMatch(match[1], /overflow-y:\s*auto/);
});

test("browser app exposes review, custom-card and import-export interactions", () => {
  const app = read("js/app.js");
  assert.match(app, /reviewCard/);
  assert.match(app, /normalizeImportedCards/);
  assert.match(app, /exportCustomCards/);
  assert.match(app, /touchstart/);
  assert.match(app, /keydown/);
});
