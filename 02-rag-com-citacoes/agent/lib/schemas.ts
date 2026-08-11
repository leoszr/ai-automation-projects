import { z } from "zod";
export const accessSchema = z.object({ tenantId: z.string().min(1), authorizationScopes: z.array(z.string().min(1)).min(1) });
