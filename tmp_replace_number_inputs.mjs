import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const roots = [
  "D:/laragon/www/SurajPlasticInd/resources/js",
  "D:/laragon/www/SurajPlasticInd/src",
];

async function walk(dir, acc = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, acc);
    else if (entry.name.endsWith(".tsx")) acc.push(full);
  }
  return acc;
}

let files = 0;
let count = 0;
for (const root of roots) {
  const list = await walk(root);
  for (const file of list) {
    const text = await readFile(file, "utf8");
    if (!text.includes('type="number"')) continue;
    const replacements = text.split('type="number"').length - 1;
    await writeFile(file, text.replaceAll('type="number"', 'type="text" inputMode="decimal"'), "utf8");
    files += 1;
    count += replacements;
    console.log(file);
  }
}
console.log(`updated ${files} files, ${count} replacements`);
