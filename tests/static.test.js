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
  assert.match(html, /class="panel-section search-section"/);
  assert.match(html, /class="panel-section mode-section"/);
  assert.match(html, /class="panel-section topic-section"/);
  assert.match(html, /class="panel-section layer-section"/);
  assert.match(html, /class="panel-section progress-section"/);
});

test("static entrypoint includes a mobile topic dropdown trigger", () => {
  const html = read("index.html");
  assert.ok(html.includes('id="mobileTopicToggle"'));
  assert.ok(html.includes('aria-controls="topicBar"'));
  assert.ok(html.includes('aria-expanded="false"'));
});

test("static entrypoint exposes a GitHub source link in the header", function() {
  const html = read("index.html");
  assert.ok(html.includes('id="githubSourceLink"'));
  assert.ok(html.includes('href="https://github.com/chenge886/Agent-------"'));
  assert.ok(html.includes('target="_blank"'));
  assert.ok(html.includes('rel="noopener noreferrer"'));
  assert.ok(html.includes('aria-label="查看 GitHub 源码"'));
});

test("header keeps the GitHub source link grouped with header actions", () => {
  const html = read("index.html");
  const actionsStart = html.indexOf('<div class="hero-actions">');
  const githubStart = html.indexOf('id="githubSourceLink"');
  const actionsEnd = html.indexOf('</div>', actionsStart);
  assert.ok(actionsStart >= 0, "hero actions should exist");
  assert.ok(githubStart > actionsStart && githubStart < actionsEnd, "GitHub link should be inside the header action group");
});

test("stylesheet includes responsive, flip-card and touch-friendly layout rules", () => {
  const css = read("css/style.css");
  assert.match(css, /\.flashcard\.is-flipped/);
  assert.match(css, /@media \(max-width: 720px\)/);
  assert.match(css, /touch-action: pan-y/);
  assert.match(css, /border-radius: 8px/);
  assert.match(css, /\.github-link\s*\{/);
  assert.match(css, /\.github-link svg\s*\{/);
  assert.match(css, /\.sr-only\s*\{/);
  assert.match(css, /\.hero-actions\s*\{[\s\S]*margin-left:\s*auto;[\s\S]*justify-content:\s*flex-end;/);
  assert.doesNotMatch(css, /\.hero-github-link/);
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

test("mobile layout keeps only title, topic filter, card and compact controls", () => {
  const css = read("css/style.css");
  const mobile = css.match(/@media \(max-width: 720px\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(mobile, "mobile breakpoint should exist");
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.app-shell\s*\{[\s\S]*height:\s*100dvh;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.hero\s*\{[\s\S]*display:\s*grid;[\s\S]*grid-template-columns:\s*minmax\(92px,\s*auto\) minmax\(0,\s*1fr\) 34px;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.mobile-topic-toggle\s*\{[\s\S]*display:\s*inline-flex;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.hero-actions\s*\{[\s\S]*grid-column:\s*3;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.hero-actions\s*\{[\s\S]*display:\s*flex;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.hero-actions \.btn,\s*[\s\S]*\.hero-actions \.file-btn,\s*[\s\S]*\.hero-actions #importFile\s*\{[\s\S]*display:\s*none;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.stats-grid,\s*[\s\S]*\.search-section,\s*[\s\S]*\.mode-section,\s*[\s\S]*\.layer-section,\s*[\s\S]*\.progress-section\s*\{[\s\S]*display:\s*none;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.topic-section\s*\{[\s\S]*display:\s*block;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*#topicBar\s*\{[\s\S]*display:\s*none;[\s\S]*flex-direction:\s*column;[\s\S]*overflow-y:\s*auto;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*#topicBar\.is-open\s*\{[\s\S]*display:\s*flex;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.layout\s*\{[\s\S]*grid-template-rows:\s*0 minmax\(0,\s*1fr\);/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.study-panel\s*\{[\s\S]*grid-template-rows:\s*auto minmax\(0,\s*1fr\) auto auto;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.nav-row \.btn\s*\{[\s\S]*min-height:\s*40px;/);
});

test("browser app exposes review, custom-card and import-export interactions", () => {
  const app = read("js/app.js");
  assert.match(app, /reviewCard/);
  assert.match(app, /normalizeImportedCards/);
  assert.match(app, /exportCustomCards/);
  assert.match(app, /mobileTopicToggle/);
  assert.match(app, /setTopicMenuOpen/);
  assert.match(app, /aria-expanded/);
  assert.match(app, /is-open/);
  assert.match(app, /touchstart/);
  assert.match(app, /keydown/);
});
