// Who uses a screen and where it is in the menu. Read from the menu and the server's
// default permissions, so the guide cannot say something different from them.
import { DEFAULT_PERMISSIONS } from "../../../server/src/config/permissions.js";
import { NAV } from "../config/nav.js";
import { ROLES, roleLabel } from "../config/roles.js";

// What "working on it" means where it is not adding a record. null: the screen is only for reading.
const WORK = { "/dashboard": null, "/bills": null, "/dues": null, "/reports": null, "/activity": null, "/floor": "edit", "/settings": "edit" };

export function whoWhere(path) {
  const group = NAV.find((g) => g.items.some((i) => i.to === path)), item = group?.items.find((i) => i.to === path);
  if (!item) return null;
  const action = path in WORK ? WORK[path] : "create";
  const able = (what) => [ROLES.OWNER, ...Object.keys(DEFAULT_PERMISSIONS).filter((r) => DEFAULT_PERMISSIONS[r][item.module].includes(what))];
  const work = action ? able(action) : [];
  return { action, menu: [group.label, item.label], work: work.map(roleLabel), see: able("view").filter((r) => !work.includes(r)).map(roleLabel) };
}
