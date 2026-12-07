#!/usr/bin/env node
/*
  Writes every human-readable string in every .html page to <outDir>/<page>.txt,
  one text node (or attribute value) per line, in document order.

  Usage:
    node tools/extract-text.js            writes tools/baseline/ (the frozen
                                          originals; refuses to overwrite them)
    node tools/extract-text.js <outDir>   writes somewhere else, for comparison:
      git diff --no-index --ignore-space-at-eol tools/baseline <outDir>

  Included: text nodes, <title>, alt / aria-label / title / placeholder
  attributes (plus aria-description, aria-placeholder, aria-roledescription,
  aria-valuetext), labels of input buttons, and the content of description,
  Open Graph and Twitter <meta> tags.
  Excluded: comments, <script> (including JSON-LD) and <style>.
  No dependencies.
*/
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BASELINE = path.join(__dirname, "baseline");
const SKIP_DIRS = new Set([".git", "node_modules", "tools"]);

const TEXT_ATTRS = new Set([
  "alt", "aria-label", "title", "placeholder",
  "aria-description", "aria-placeholder", "aria-roledescription", "aria-valuetext",
]);

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  copy: "©", reg: "®", trade: "™", deg: "°", middot: "·", bull: "•",
  ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’",
  ldquo: "“", rdquo: "”", laquo: "«", raquo: "»", times: "×",
  larr: "←", rarr: "→", uarr: "↑", darr: "↓",
};

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, body) => {
    if (body[0] === "#") {
      const hex = body[1] === "x" || body[1] === "X";
      return String.fromCodePoint(parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10));
    }
    // Fail loudly rather than record a word wrongly.
    if (!(body in NAMED_ENTITIES)) throw new Error("Unknown HTML entity: " + match);
    return NAMED_ENTITIES[body];
  });
}

// Collapses HTML whitespace only, so a non-breaking space stays distinct.
function collapse(s) {
  return s.replace(/[ \t\r\n\f]+/g, " ").replace(/^ | $/g, "");
}

function parseAttributes(source) {
  const attrs = [];
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(source))) {
    const value = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] || "";
    attrs.push([m[1].toLowerCase(), value]);
  }
  return attrs;
}

function extract(html) {
  const lines = [];
  const push = (raw) => {
    const text = collapse(decodeEntities(raw));
    if (text) lines.push(text);
  };

  // Comment | doctype/declaration | tag (quoted attribute values may contain ">")
  const token = /<!--[\s\S]*?-->|<![^>]*>|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  let last = 0;
  let m;

  while ((m = token.exec(html))) {
    push(html.slice(last, m.index));
    last = token.lastIndex;

    const [, closing, rawName, attrSource] = m;
    if (!rawName || closing) continue;

    const name = rawName.toLowerCase();
    const attrs = parseAttributes(attrSource);
    const get = (key) => (attrs.find((a) => a[0] === key) || [])[1];

    if (name === "meta") {
      const key = (get("name") || get("property") || "").toLowerCase();
      const isText = key === "description" || /^(og|twitter):/.test(key);
      if (isText && get("content") !== undefined) push(get("content"));
    }

    for (const [attr, value] of attrs) {
      if (TEXT_ATTRS.has(attr)) push(value);
      if (attr === "value" && name === "input" && /^(button|submit|reset)$/i.test(get("type") || "")) {
        push(value);
      }
    }

    // Raw-text elements: their contents are not markup.
    if (/^(script|style|title|textarea)$/.test(name)) {
      const end = new RegExp("</" + name + "\\s*>", "ig");
      end.lastIndex = last;
      const found = end.exec(html);
      const stop = found ? found.index : html.length;
      if (name === "title" || name === "textarea") push(html.slice(last, stop));
      last = token.lastIndex = found ? end.lastIndex : html.length;
    }
  }
  push(html.slice(last));
  return lines;
}

function findPages(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : findPages(full);
    return /\.html?$/i.test(entry.name) ? [full] : [];
  });
}

function main() {
  const outDir = process.argv[2] ? path.resolve(process.argv[2]) : BASELINE;
  const outputs = findPages(ROOT).sort().map((page) => {
    const rel = path.relative(ROOT, page);
    const name = rel.replace(/\.html?$/i, "").split(path.sep).join("__") + ".txt";
    return { rel, file: path.join(outDir, name), lines: extract(fs.readFileSync(page, "utf8")) };
  });

  if (path.relative(BASELINE, outDir) === "" && outputs.some((o) => fs.existsSync(o.file))) {
    console.error("tools/baseline/ already holds the frozen originals. Pass another output directory.");
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  for (const { rel, file, lines } of outputs) {
    fs.writeFileSync(file, lines.join("\n") + "\n", "utf8");
    console.log(rel + " -> " + path.relative(ROOT, file) + " (" + lines.length + " lines)");
  }
}

if (require.main === module) main();
module.exports = { extract };
