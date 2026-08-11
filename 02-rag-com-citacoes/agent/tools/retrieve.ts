import { defineTool } from "eve/tools";
import { z } from "zod";
import { InMemoryVectorRepository } from "../lib/repository";
import { retrieve } from "../lib/rag";
import { accessSchema } from "../lib/schemas";
const repository = new InMemoryVectorRepository();
export { repository };
export default defineTool({ description: "Recupera trechos autorizados do corpus para fundamentar uma resposta.", inputSchema: z.object({ query: z.string().min(1), access: accessSchema, topK: z.number().int().min(1).max(20).default(5), minScore: z.number().min(0).max(1).default(0.15) }), async execute(input) { return retrieve(repository, input); } });
