import { crudService } from "../../core/crud.js";
import { parse } from "../../core/validation.js";
import { LibraryItem } from "./library.model.js";
import { attrsSchema } from "./library.validation.js";
import { LIBRARY_TYPES } from "./library.types.js";

const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || `item_${Date.now()}`;
export const service = crudService(LibraryItem, {
  sort: "name", filters: ["type", "active"], search: ["name", "code", "nameGu", "nameHi", "attrs.shade", "attrs.brand"],
  hooks: {
    beforeCreate: (ctx, d) => { d.code = d.code || slug(d.name); },
    beforeUpdate: (ctx, doc, d) => { if (d.attrs) d.attrs = parse(attrsSchema[doc.type], { ...doc.attrs, ...d.attrs }); },
  },
});
export const types = () => LIBRARY_TYPES;
// Active items as { type: [items] } for pickers all over the app
export const pickList = async (ctx) => {
  const items = await LibraryItem.find(ctx.where({ archived: false, active: true })).select("type code name nameGu nameHi attrs").sort("name").lean();
  if (!ctx.seesMoney) for (const i of items) for (const f of LIBRARY_TYPES[i.type]?.fields || []) if (f.type === "money") delete i.attrs?.[f.key];
  return items.reduce((all, i) => { (all[i.type] ||= []).push(i); return all; }, {});
};
// Frozen copy of the presets an order was priced with (see order.service)
export const snapshot = async (ctx, ids) => LibraryItem.find(ctx.where({ _id: { $in: ids } })).select("type code name attrs").lean();
