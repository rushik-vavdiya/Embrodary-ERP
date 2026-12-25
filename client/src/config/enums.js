// Codes stored by the API. The screen shows them translated, through code().
export { BILLING_METHODS, EXTRA_BASIS } from "../../../shared/billing.js";
export const PARTY_KINDS = ["customer", "trader", "garment_manufacturer", "contractor", "job_worker", "subcontractor", "supplier", "transporter"];
export const ORDER_TYPES = ["direct", "job_work", "contractor", "wholesale", "customer_fabric", "own_fabric", "subcontracted"];
export const STAGES = ["order", "design_approval", "digitizing", "sample_approval", "material_prep", "assigned", "production", "quality", "rework", "packing", "dispatched", "invoiced", "closed"];
export const PRIORITIES = ["low", "normal", "high", "urgent"];
export const QUOTE_STATUSES = ["enquiry", "draft", "sent", "accepted", "rejected", "converted"];
export const MACHINE_STATUSES = ["running", "idle", "setup", "thread_change", "design_change", "maintenance", "breakdown", "offline"];
export const MAINTENANCE_TYPES = ["preventive", "breakdown", "needle", "spare_part"];
export const ITEM_CATEGORIES = ["thread", "needle", "fabric", "bobbin", "backing", "sequin", "cord", "packaging", "spare_part", "other"];
export const MOVES = ["opening", "receipt", "issue", "return", "transfer_in", "transfer_out", "adjustment", "reversal"];
export const PAY_MODES = ["cash", "bank", "upi", "cheque", "card"];
export const WAGE_TYPES = ["monthly", "daily", "per_shift", "per_piece", "per_1000_stitches"];
export const DESIGN_STATUSES = ["draft", "in_review", "changes_requested", "approved"];
export const RESPONSIBLE = ["operator", "machine", "material", "design", "customer", "subcontractor"];
export const LANGUAGE_OPTIONS = [{ value: "en", label: "English", plain: true }, { value: "gu", label: "ગુજરાતી", plain: true }, { value: "hi", label: "हिन्दी", plain: true }];
