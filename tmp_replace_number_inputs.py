from pathlib import Path

roots = [
    Path(r"D:/laragon/www/SurajPlasticInd/resources/js"),
    Path(r"D:/laragon/www/SurajPlasticInd/src"),
]
count = 0
files = 0
for root in roots:
    for p in root.rglob("*.tsx"):
        text = p.read_text(encoding="utf-8")
        if 'type="number"' not in text:
            continue
        replacements = text.count('type="number"')
        new = text.replace('type="number"', 'type="text" inputMode="decimal"')
        p.write_text(new, encoding="utf-8")
        files += 1
        count += replacements
        print(p)
print(f"updated {files} files, {count} replacements")
