import { z } from "zod";

export const uploadSchema = z.object({ module: z.enum(["quality", "employees", "designs", "machines", "expenses"]) });
