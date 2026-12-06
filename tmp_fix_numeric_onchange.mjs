import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const roots = [
  "D:/laragon/www/SurajPlasticInd/resources/js",
  "D:/laragon/www/SurajPlasticInd/src",
];

const replacements = [
  ["qtyKg: Number(event.target.value) || 0", "qtyKg: event.target.value"],
  ["qtyKg: Number(e.target.value) || 0", "qtyKg: e.target.value"],
  ["ratePerKg: Number(event.target.value) || 0", "ratePerKg: event.target.value"],
  ["ratePerKg: Number(e.target.value) || 0", "ratePerKg: e.target.value"],
  ["const qtyKg = Number(event.target.value) || 0;", "const qtyKg = event.target.value;"],
  ["const qtyKg = Number(e.target.value) || 0;", "const qtyKg = e.target.value;"],
  ["const ratePerKg = Number(event.target.value) || 0;", "const ratePerKg = event.target.value;"],
  ["const ratePerKg = Number(e.target.value) || 0;", "const ratePerKg = e.target.value;"],
  ["amount: Number(event.target.value) || 0", "amount: event.target.value"],
  ["amount: Number(e.target.value) || 0", "amount: e.target.value"],
  ["{ qtyKg: Number(event.target.value) }", "{ qtyKg: event.target.value }"],
  ["{ qtyKg: Number(e.target.value) }", "{ qtyKg: e.target.value }"],
  ["{ ratePerKg: Number(event.target.value) }", "{ ratePerKg: event.target.value }"],
  ["{ ratePerKg: Number(e.target.value) }", "{ ratePerKg: e.target.value }"],
];

async function walk(dir, acc = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, acc);
    else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) acc.push(full);
  }
  return acc;
}

let files = 0;
let count = 0;
for (const root of roots) {
  const list = await walk(root);
  for (const file of list) {
    let text = await readFile(file, "utf8");
    let local = 0;
    for (const [from, to] of replacements) {
      if (!text.includes(from)) continue;
      const n = text.split(from).length - 1;
      text = text.replaceAll(from, to);
      local += n;
    }
    if (local > 0) {
      await writeFile(file, text, "utf8");
      files += 1;
      count += local;
      console.log(`${local} ${file}`);
    }
  }
}
console.log(`updated ${files} files, ${count} replacements`);
