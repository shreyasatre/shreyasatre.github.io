// Vault repo (shreyasatre/Swayamved): save this file as .github/workflows/build-writings.mjs
// Used by publish-articles.yml. Usage: node build-writings.mjs <source folder> <output folder>
//
// Copies every .md note whose front matter has `publish: true` into the output folder under a
// web-friendly name, and writes index.json describing them, newest first.

import fs from "node:fs";
import path from "node:path";

const [src, out] = process.argv.slice(2);
if (!src || !out) {
  console.error("Usage: node build-writings.mjs <source folder> <output folder>");
  process.exit(1);
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july",
  "august", "september", "october", "november", "december"];

// Front matter: a --- block of "key: value" lines at the very top of the note.
function splitFrontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { meta, body: text.slice(m[0].length) };
}

// "Fear of Failing Routines" -> "fear-of-failing-routines"
function slugify(name) {
  return name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// "2026-12-01", or an italic line like "_December 1, 2026._" -> "2026-12-01"
function findDate(meta, body) {
  const fromMeta = String(meta.date || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (fromMeta) return `${fromMeta[1]}-${fromMeta[2]}-${fromMeta[3]}`;
  const line = body.match(/^[_*]\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\.?\s*[_*]\s*$/m);
  if (line) {
    const month = MONTHS.indexOf(line[1].toLowerCase());
    if (month >= 0) return `${line[3]}-${String(month + 1).padStart(2, "0")}-${line[2].padStart(2, "0")}`;
  }
  return null;
}

// Markdown -> plain text, good enough for an excerpt and a word count.
function plain(md) {
  return md
    .replace(/!\[\[[^\]]*\]\]/g, "")                         // Obsidian embeds
    .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2")           // [[link|text]] -> text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")                     // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")                  // [text](url) -> text
    .replace(/[*_`~>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const entries = [];
const used = new Set();

for (const file of fs.readdirSync(src).filter((f) => f.toLowerCase().endsWith(".md")).sort()) {
  const text = fs.readFileSync(path.join(src, file), "utf8");
  const { meta, body } = splitFrontMatter(text);
  if (String(meta.publish).toLowerCase() !== "true") continue;

  const heading = body.match(/^#\s+(.+)$/m);
  const title = meta.title || (heading ? heading[1].trim() : path.basename(file, ".md"));
  const date = findDate(meta, body);
  if (!date) {
    console.warn(`Skipped "${file}": no date. Add "date: YYYY-MM-DD" to its front matter.`);
    continue;
  }

  let slug = slugify(path.basename(file, ".md")) || "writing";
  while (used.has(slug)) slug += "-2";
  used.add(slug);

  // Paragraphs of the body, without the title line and the italic date line.
  const paragraphs = body
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^#\s/.test(p) && !/^[_*][^_*]+[_*]$/.test(p));

  entries.push({
    slug,
    title,
    date,
    excerpt: plain(paragraphs[0] || ""),
    words: plain(paragraphs.join(" ")).split(" ").filter(Boolean).length,
  });

  // The essay page shows the note's first "# heading" as its title. If the title lives only in
  // the front matter, add that heading so the published page still has one.
  let published = body.replace(/^\s+/, "");
  if (!heading) published = `# ${title}\n\n${published}`;
  fs.writeFileSync(path.join(out, `${slug}.md`), published);
  console.log(`Publishing: ${file} -> ${slug}.md (${date})`);
}

entries.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
fs.writeFileSync(path.join(out, "index.json"), JSON.stringify(entries, null, 2) + "\n");
console.log(`${entries.length} writing(s) in index.json`);
