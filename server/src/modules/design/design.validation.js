import { count, name, objectId, optId, str, z } from "../../core/validation.js";
import { FORMATS } from "../../../../shared/stitch-engine/index.js";

const mm = z.number().min(-10000).max(10000);
const point = z.object({ x: mm, y: mm });
const handle = z.tuple([mm, mm]).nullish(); // Bezier handle, [dx, dy] from its node
const node = point.extend({ in: handle, out: handle });
const value = z.union([z.number().min(-10000).max(10000), z.boolean(), z.string().max(40), z.null()]);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Choose a colour");
const color = z.object({ hex, name: z.string().max(80).nullish(), code: z.string().max(40).nullish(), threadId: z.string().max(40).nullish() });
const object = z.object({
  id: z.string().min(1).max(40), name: z.string().max(120), subpaths: z.array(z.object({ closed: z.boolean(), nodes: z.array(node).max(20000) })).max(2000), matrix: z.array(z.number().min(-1e5).max(1e5)).length(6),
  stitch: z.object({ type: z.string().max(30) }).catchall(value), color: color.optional(), hidden: z.boolean().optional(), locked: z.boolean().optional(), group: z.string().max(40).nullish(), reverse: z.boolean().optional(), text: z.object({ value: z.string().max(200), font: z.string().max(40), size: z.number().min(1).max(500), spacing: z.number().min(-50).max(200).optional() }).optional(),
});
const settings = z.object({ maxStitch: z.number().min(1).max(12.1), minStitch: z.number().min(0).max(3), trimDistance: z.number().min(0).max(100), tieIn: z.boolean(), tieOff: z.boolean(), denseLimit: z.number().min(1).max(200), bobbinRatio: z.number().min(0).max(5), threadAllowance: z.number().min(0).max(10) }).partial();
const b64 = z.string().max(12_000_000).regex(/^[A-Za-z0-9+/]*={0,2}$/, "Invalid data");
export const doc = z.object({
  version: z.literal(1), frame: z.object({ width: z.number().min(5).max(10000), height: z.number().min(5).max(10000), name: z.string().max(80).nullish(), shape: z.string().max(20).nullish() }), settings: settings.optional(), objects: z.array(object).max(5000).optional(),
  imported: z.object({ xy: b64, cmd: b64, count: count.max(1_000_000), colors: z.array(color).max(500), scale: z.number().min(0.1).max(10).optional(), format: z.string().max(10).optional() }).nullish(),
}).refine((d) => d.imported || d.objects, "Invalid data");
export const meta = z.object({ name, code: str(40).optional(), partyId: optId, productType: str().optional(), fabricType: str().optional(), workType: str().optional(), tags: z.array(str(40)).max(20).optional(), notes: str(2000).optional() });
export const create = meta.extend({ doc: doc.optional() });
export const saveDoc = z.object({ doc, revision: count });
export const version = z.object({ note: str(300).optional() });
export const exportFile = z.object({ format: z.enum([...Object.keys(FORMATS), "svg", "json"]) });
export const decide = z.object({ decision: z.enum(["approve", "changes", "comment", "submit"]), text: str(2000).optional() }).refine((v) => v.decision === "approve" || v.decision === "submit" || v.text, { path: ["text"], message: "Write a comment" });
export const share = z.object({ days: count.min(1).max(90).default(14) });
export const respond = z.object({ name: str(80).min(1, "This field is required"), decision: z.enum(["approve", "changes", "comment"]), text: str(2000).optional() }).refine((v) => v.decision === "approve" || v.text, { path: ["text"], message: "Write a comment" });
export { objectId };
