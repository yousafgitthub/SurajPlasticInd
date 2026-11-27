import fs from "fs";
import path from "path";

const pagesRoot = "resources/js/Pages";

function pageFiles(dir, base = "") {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...pageFiles(full, rel));
    else if (e.name.endsWith(".tsx")) {
      const name = rel.replace(/\.tsx$/, "").replace(/\\/g, "/");
      out.push(name);
    }
  }
  return out;
}

const pages = pageFiles(pagesRoot);
const lines = [
  "<?php",
  "",
  "use App\\Http\\Controllers\\PageController;",
  "use Illuminate\\Support\\Facades\\Route;",
  "",
];

function inertiaNameToUri(name) {
  if (name === "Dashboard") return "/";
  let uri = name
    .replace(/\/Dashboard$/, "")
    .split("/")
    .map((seg) => {
      if (seg === "id" || seg === "edit" || seg === "new") return seg;
      return seg.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
    })
    .join("/");
  uri = "/" + uri.replace(/^\/+/, "");
  uri = uri.replace(/\bid\b/g, "{id}");
  return uri;
}

function inertiaComponent(name) {
  return name.replace(/\//g, "/");
}

for (const name of pages.sort()) {
  let uri = inertiaNameToUri(name);
  if (uri.includes("{id}") && uri.includes("/edit")) {
    // already correct
  }
  const hasId = name.includes("/id/");
  const props = hasId ? ", 'id'" : "";
  const methods = hasId ? "[\n        'id' => '[\\w-]+',\n    ]" : "";

  if (name === "Dashboard") {
    lines.push("Route::get('/', [PageController::class, 'show'])->defaults('page', 'Dashboard');");
    continue;
  }

  const routePath = uri === "/" ? "/" : uri;
  const pageProp = inertiaComponent(name);

  if (hasId) {
    lines.push(
      `Route::get('${routePath}', [PageController::class, 'show'])->defaults('page', '${pageProp}')${methods ? "->where([" + methods.slice(1) : ""}`,
    );
    if (methods) {
      lines.push(`${methods}]);`);
    } else {
      lines.push(`->where(['id' => '[\\w-]+']);`);
    }
  } else {
    lines.push(`Route::get('${routePath}', [PageController::class, 'show'])->defaults('page', '${pageProp}');`);
  }
}

lines.push("");
lines.push("Route::fallback([PageController::class, 'notFound']);");
lines.push("");

fs.writeFileSync("routes/web.php", lines.join("\n"));
console.log("Routes:", pages.length);