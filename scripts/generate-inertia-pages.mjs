import fs from "fs";
import path from "path";

const appRoot = "src/app/(workspace)";
const outRoot = "resources/js/Pages";

function walk(dir, base = "") {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const rel = base ? `${base}/${e.name}` : e.name;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, rel);
    else if (e.name === "page.tsx") {
      const content = fs.readFileSync(full, "utf8");
      if (rel.includes("[...slug]") || content.includes("not-found")) continue;

      const compMatch = content.match(/import \{ (\w+) \} from "(@\/[^"]+)"/);
      if (!compMatch) {
        console.log("SKIP", rel, "no component import");
        continue;
      }

      const comp = compMatch[1];
      const importFrom = compMatch[2];
      const jsxProp = content.match(new RegExp(`<${comp}[\\s\\S]*?(\\w+)=\\{params\\.(\\w+)\\}`));
      const routeKey = jsxProp?.[2] ?? "id";
      const componentProp = jsxProp?.[1] ?? "id";

      let pagePath = rel.replace(/\/page\.tsx$/, "");
      if (pagePath === "page.tsx" || pagePath === "page") pagePath = "Dashboard";
      else pagePath = pagePath.replace(/\[(\w+)\]/g, "$1");

      const outFile = path.join(outRoot, `${pagePath}.tsx`);
      fs.mkdirSync(path.dirname(outFile), { recursive: true });

      let body;
      if (jsxProp) {
        body = `import { ${comp} } from "${importFrom}";\n\nexport default function Page({ ${routeKey} }: { ${routeKey}: string }) {\n  return <${comp} ${componentProp}={${routeKey}} />;\n}\n`;
      } else {
        const dashboardWrap =
          comp === "DashboardScreen"
            ? 'import { Suspense } from "react";\n\n'
            : "";
        const dashReturn =
          comp === "DashboardScreen"
            ? `  return (\n    <Suspense fallback={<div className="h-80 animate-pulse rounded-card bg-white" aria-label="Loading dashboard" />}>\n      <${comp} />\n    </Suspense>\n  );`
            : `  return <${comp} />;`;
        body = `import { ${comp} } from "${importFrom}";\n${dashboardWrap}export default function Page() {\n${dashReturn}\n}\n`;
      }

      fs.writeFileSync(outFile, body);
      console.log("WROTE", outFile);
    }
  }
}

walk(appRoot);

const settingsBody = `import { SettingsPage } from "@/components/shell/SettingsPage";\n\nexport default function Page() {\n  return <SettingsPage />;\n}\n`;
fs.writeFileSync(path.join(outRoot, "settings.tsx"), settingsBody);

for (const w of [
  { href: "/waste/register", label: "Waste Register", file: "waste/register" },
  { href: "/waste/stock", label: "Waste Stock", file: "waste/stock" },
]) {
  const body = `import { PlaceholderPage } from "@/components/shell/PlaceholderPage";\n\nexport default function Page() {\n  return <PlaceholderPage label="${w.label}" group="Waste Management" href="${w.href}" />;\n}\n`;
  fs.mkdirSync(path.dirname(path.join(outRoot, w.file)), { recursive: true });
  fs.writeFileSync(path.join(outRoot, `${w.file}.tsx`), body);
}

console.log("done");