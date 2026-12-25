import { z } from "zod";

export const activeSchema = z.object({ isActive: z.boolean() });
