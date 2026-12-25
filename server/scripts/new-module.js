// Creates a new business module with working CRUD and registers its routes.
//   npm run new-module -- yarn-lot                 (permissions follow "settings")
//   npm run new-module -- yarn-lot inventory       (permissions follow "inventory")
// Records belong to one business (the tenant guard enforces it), changes go to the
// activity log, and "delete" archives. The permission names are in config/permissions.js.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const name = (process.argv[2] || "").trim().toLowerCase();
const permission = (process.argv[3] || "settings").trim();
const { MODULES } = await import("../src/config/permissions.js");

if (!/^[a-z][a-z0-9-]*$/.test(name) || !MODULES.includes(permission)) {
  console.error(`Usage: npm run new-module -- <name> [permission]\nPermissions: ${MODULES.join(", ")}`);
  process.exit(1);
}

const camel = name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const Pascal = camel[0].toUpperCase() + camel.slice(1);
const title = name.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const plural = name.endsWith("s") ? name : name.endsWith("y") ? `${name.slice(0, -1)}ies` : `${name}s`;

const moduleDir = path.join(serverDir, "src", "modules", name);
if (fs.existsSync(moduleDir)) {
  console.error(`Module "${name}" already exists: ${moduleDir}`);
  process.exit(1);
}

const files = {
  [`${name}.model.js`]: `import { defineModel, text } from "../../core/model.js";

// businessId, archived, createdBy and timestamps are added for you
export const ${Pascal} = defineModel("${Pascal}", {
  name: { type: String, required: true, trim: true, maxlength: 120 },
  notes: text,
});
`,
  [`${name}.routes.js`]: `import { crudController, crudRoutes, crudService } from "../../core/crud.js";
import { name, str, z } from "../../core/validation.js";
import { ${Pascal} } from "./${name}.model.js";

// Same fields as ${name}.model.js
const schema = z.object({ name, notes: str(1000).optional() });
const service = crudService(${Pascal}, { search: ["name"], sort: "name" });
const controller = crudController(service, { title: "${title}", columns: [{ key: "name", label: "Name" }, { key: "notes", label: "Notes" }] });

export default crudRoutes("${permission}", controller, { create: schema, update: schema.partial() });
`,
};

fs.mkdirSync(moduleDir, { recursive: true });
for (const [file, content] of Object.entries(files)) fs.writeFileSync(path.join(moduleDir, file), content);

const routesFile = path.join(serverDir, "src", "routes", "v1.routes.js");
let routes = fs.readFileSync(routesFile, "utf8");
const importMarker = "// new-module: imports", routeMarker = "// new-module: routes";
if (routes.includes(importMarker) && routes.includes(routeMarker)) {
  routes = routes
    .replace(importMarker, `import ${camel}Routes from "../modules/${name}/${name}.routes.js";\n${importMarker}`)
    .replace(routeMarker, `router.use("/${plural}", ${camel}Routes);\n${routeMarker}`);
  fs.writeFileSync(routesFile, routes);
  console.log(`Registered /api/v1/${plural} in src/routes/v1.routes.js`);
} else console.log(`Markers not found in v1.routes.js. Register ${name}.routes.js yourself.`);
console.log(`Created src/modules/${name}/. Client page: npm run new-page -- ${name} ${permission}`);
