#!/usr/bin/env node
/*
  Checks that the pages still say exactly what tools/baseline/ says.

  Usage:  node tools/compare-text.js          differences only
          node tools/compare-text.js --list   also print each page's word counts

  For each page it strips the tags, decodes entities, collapses whitespace and
  keeps alt / aria-label / title attributes, <title> and the meta description
  in document order. Two results are reported:
    1. the ordered text stream, and
    2. a sorted word-and-count list (so moved text is distinguishable from
       changed text).
  The only differences allowed are the two typo fixes and the authorised footer
  change below. The page must equal the baseline with exactly those edits
  applied: nothing more, nothing missing. The #contact section must not
  mention support at all.

  Open Graph and Twitter tags are not part of the stream. Instead, each value
  must be a verbatim copy of the title or description, a URL, or a card-type
  keyword. Reads only; never writes to tools/baseline/. No dependencies.
*/
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BASELINE = path.join(__dirname, "baseline");
const ALLOWED = [["effectivley", "effectively"], ["Experince", "Experience"]];
// Authorised footer change, once per page, shown with the heading that anchors it:
// the lone "Email" link becomes two links, followed by "LinkedIn".
const FOOTER = { from: "Connect Email", to: "Connect Info Email Support Email LinkedIn" };

// Removing these tags leaves no gap; every other tag separates words.
const INLINE = new Set(["a", "abbr", "b", "cite", "code", "em", "i", "mark", "q",
  "small", "span", "strong", "sub", "sup", "time", "u", "wbr"]);
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“",
  rdquo: "”", copy: "©", reg: "®", trade: "™", middot: "·" };

const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, b) => {
  if (b[0] === "#") {
    const hex = b[1].toLowerCase() === "x";
    return String.fromCodePoint(parseInt(b.slice(hex ? 2 : 1), hex ? 16 : 10));
  }
  if (!(b in NAMED)) throw new Error("Unknown HTML entity: " + m);
  return NAMED[b];
});
const collapse = (s) => s.replace(/[ \t\r\n\f]+/g, " ").trim();

function attributes(src) {
  const out = {};
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(src))) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return out;
}

function read(html) {
  const source = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<![^>]*>/g, " ");
  const tag = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  let stream = "";
  let last = 0;
  let title = "";
  let description = "";
  const social = [];
  let m;

  while ((m = tag.exec(source))) {
    const [whole, closing, rawName, attrSource] = m;
    const name = rawName.toLowerCase();
    const before = decode(source.slice(last, m.index));
    stream += before;
    last = m.index + whole.length;
    if (name === "title" && closing) title = collapse(before);
    if (!INLINE.has(name)) stream += " ";
    if (closing) continue;

    const a = attributes(attrSource);
    if (name === "meta") {
      const key = (a.name || a.property || "").toLowerCase();
      if (key === "description") {
        description = collapse(a.content || "");
        stream += " " + a.content + " ";
      } else if (/^(og|twitter):/.test(key)) {
        social.push([key, collapse(a.content || "")]);
      }
    }
    for (const key of ["alt", "aria-label", "title", "aria-description",
      "aria-roledescription", "placeholder"]) {
      if (a[key]) stream += " " + a[key] + " ";
    }
  }
  stream += decode(source.slice(last));
  return { text: collapse(stream), title, description, social };
}

// Longest-common-subsequence diff over words.
function diff(a, b) {
  const t = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    }
  }
  const hunks = [];
  let i = 0, j = 0, hunk = null;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; hunk = null; continue; }
    if (!hunk) hunks.push((hunk = { at: i, removed: [], added: [] }));
    if (j >= b.length || (i < a.length && t[i + 1][j] >= t[i][j + 1])) hunk.removed.push(a[i++]);
    else hunk.added.push(b[j++]);
  }
  return hunks;
}

const counts = (words) => words.reduce((map, w) => map.set(w, (map.get(w) || 0) + 1), new Map());
const stripPunct = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

// The baseline with the authorised edits applied, plus a note of each one.
function authorised(base) {
  const notes = [];
  const words = base.map((w, i) => {
    const fix = ALLOWED.find(([from]) => stripPunct(w) === from);
    if (!fix) return w;
    const out = w.replace(fix[0], fix[1]);
    notes.push('typo fix, word ' + (i + 1) + ': "' + w + '" -> "' + out + '"');
    return out;
  });
  const parts = (" " + words.join(" ") + " ").split(" " + FOOTER.from + " ");
  if (parts.length !== 2) return { words, notes, error: 'baseline should contain "' + FOOTER.from + '" exactly once' };
  notes.push('footer: "' + FOOTER.from + '" -> "' + FOOTER.to + '"');
  return { words: parts.join(" " + FOOTER.to + " ").trim().split(" "), notes };
}

let failed = false;
const fail = (msg) => { failed = true; console.log("  FAIL " + msg); };

const pages = fs.readdirSync(ROOT).filter((f) => /\.html$/i.test(f)).sort();
const baselines = fs.readdirSync(BASELINE).filter((f) => f.endsWith(".txt"));
for (const b of baselines) {
  if (!pages.includes(b.replace(/\.txt$/, ".html"))) fail("page missing for baseline " + b);
}

for (const page of pages) {
  console.log("\n=== " + page + " ===");
  const file = path.join(BASELINE, page.replace(/\.html$/i, ".txt"));
  if (!fs.existsSync(file)) { fail("no baseline for this page"); continue; }

  const base = collapse(fs.readFileSync(file, "utf8")).split(" ");
  const now = read(fs.readFileSync(path.join(ROOT, page), "utf8"));
  const words = now.text.split(" ");

  const want = authorised(base);
  if (want.error) fail(want.error);

  console.log("1. Ordered text stream: baseline " + base.length + " words, page " + words.length);
  want.notes.forEach((n) => console.log("  authorised " + n));
  const hunks = diff(want.words, words);
  if (!hunks.length) console.log("  page matches the baseline plus those edits exactly");
  for (const h of hunks) {
    fail('word ' + (h.at + 1) + ': expected "' + h.removed.join(" ") + '", page has "' + h.added.join(" ") + '"');
  }

  const a = counts(base);
  const b = counts(words);
  const expected = counts(want.words);
  const changed = [...new Set([...a.keys(), ...b.keys(), ...expected.keys()])]
    .filter((w) => (a.get(w) || 0) !== (b.get(w) || 0) || (expected.get(w) || 0) !== (b.get(w) || 0))
    .sort();
  console.log("2. Sorted word-and-count list: baseline " + a.size + " distinct, page " + b.size + " distinct");
  if (!changed.length) console.log("  identical");
  for (const w of changed) {
    const line = JSON.stringify(w) + ": baseline " + (a.get(w) || 0) + ", page " + (b.get(w) || 0);
    if ((expected.get(w) || 0) === (b.get(w) || 0)) console.log("  allowed, " + line);
    else fail(line + ", expected " + (expected.get(w) || 0));
  }

  // Text, attributes and link targets of the Contact section.
  const html = fs.readFileSync(path.join(ROOT, page), "utf8");
  const contact = html.match(/<section\b[^>]*\bid="contact"[\s\S]*?<\/section>/i);
  if (page === "index.html" && !contact) fail("#contact section not found");
  if (contact) {
    if (/support/i.test(decode(contact[0]))) fail('"support" appears in the #contact section');
    else console.log("  #contact section: no mention of support");
  }

  for (const [key, value] of now.social) {
    const ok = value === now.title || value === now.description ||
      /^https:\/\/\S+$/.test(value) || /^(website|summary|summary_large_image)$/.test(value);
    if (!ok) fail(key + " introduces new wording: " + JSON.stringify(value));
  }
  console.log("3. Open Graph / Twitter tags checked: " + now.social.length);

  if (process.argv.includes("--list")) {
    for (const w of [...b.keys()].sort()) console.log(String(b.get(w)).padStart(4) + "  " + w);
  }
}

console.log("\n" + (failed ? "TEXT CHECK FAILED" : "TEXT CHECK PASSED"));
process.exit(failed ? 1 : 0);
