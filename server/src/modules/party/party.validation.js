import { count, name, optDay, optId, paise, str, z } from "../../core/validation.js";
import { BILLING_METHODS, EXTRA_BASIS } from "../../../../shared/billing.js";
import { gstin } from "../business/business.validation.js";
import { PARTY_KINDS } from "./party.model.js";

const party = z.object({
  name, code: str(30).optional(), kinds: z.array(z.enum(PARTY_KINDS)).min(1, "Choose at least one type").optional(), contact: str().optional(), phone: str(20).optional(), email: z.union([z.literal(""), z.email("Enter a valid email")]).optional(),
  gstin: gstin.optional(), address: str(500).optional(), city: str().optional(), state: str().optional(), stateCode: z.string().regex(/^$|^\d{2}$/, "State code has two digits").optional(), pincode: str(12).optional(),
  paymentTerms: count.max(365).optional(), creditLimit: paise.optional(), language: z.enum(["en", "gu", "hi"]).optional(), notes: str(1000).optional(),
});
export const createParty = party.extend({ openingBalance: z.number().int("Amounts must be whole paise").min(-1e13).max(1e13).optional() });
export const updateParty = party.partial(); // the opening balance is posted once and cannot be edited
export const extra = z.object({ label: str(80).min(1, "This field is required"), basis: z.enum(EXTRA_BASIS), rate: paise });
export const rateCard = z.object({ name, partyId: optId, direction: z.enum(["charge", "pay"]).optional(), productType: str().optional(), workType: str().optional(), method: z.enum(BILLING_METHODS), rate: paise, extras: z.array(extra).max(20).optional(), validFrom: optDay, validTo: optDay, active: z.boolean().optional() });
