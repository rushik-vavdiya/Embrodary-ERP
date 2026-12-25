// Creates a list page (table, search, add, edit, archive) for a module made with new-module.
//   npm run new-page -- yarn-lot                 (permissions follow "settings")
//   npm run new-page -- yarn-lot inventory
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
const name = (process.argv[2] || "").trim().toLowerCase();
const permission = (process.argv[3] || "settings").trim();

if (!/^[a-z][a-z0-9-]*$/.test(name) || !/^[a-z_]+$/.test(permission)) {
  console.error("Usage: npm run new-page -- <name> [permission]");
  process.exit(1);
}

const camel = name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const plural = name.endsWith("s") ? name : name.endsWith("y") ? `${name.slice(0, -1)}ies` : `${name}s`;
const title = plural.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const file = path.join(srcDir, "resources", `${name}.jsx`);
if (fs.existsSync(file)) {
  console.error(`Already exists: ${file}`);
  process.exit(1);
}

fs.writeFileSync(file, `// Fields must match server/src/modules/${name}/. Add the labels to shared/i18n/strings.txt.
export const ${camel} = {
  title: "${title}", url: "/${plural}", module: "${permission}", archive: true, add: "Add",
  columns: [{ key: "name", label: "Name" }, { key: "notes", label: "Notes" }],
  form: [{ key: "name", label: "Name", required: true }, { key: "notes", label: "Notes", type: "textarea" }],
};
`);

// Puts a line above a marker comment, with the marker's indentation
const addAtMarker = (target, marker, line) => {
  const full = path.join(srcDir, target);
  const text = fs.readFileSync(full, "utf8");
  const index = text.indexOf(marker);
  if (index === -1) return console.log(`Marker not found in ${target}. Add this yourself:\n  ${line}`);
  const start = text.lastIndexOf("\n", index) + 1;
  const indent = text.slice(start, index).match(/^\s*/)[0];
  fs.writeFileSync(full, text.slice(0, start) + indent + line + "\n" + text.slice(start));
};

addAtMarker("App.jsx", "// new-page: imports", `import { ${camel} } from "./resources/${name}.jsx";`);
addAtMarker("App.jsx", "{/* new-page: routes", `<Route path="/${plural}" element={<Allow module="${permission}"><ResourcePage key="/${plural}" config={${camel}} /></Allow>} />`);
addAtMarker("config/nav.js", "// new-page: links", `{ to: "/${plural}", label: "${title}", icon: Tag, module: "${permission}" },`);
console.log(`Created src/resources/${name}.jsx and added /${plural} to the routes and the menu.`);
