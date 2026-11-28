import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";

export function runDelete(ctx: Ctx, op: Op): Done {
  const rel = normalizeRel(op.args[0]);
  ctx.ws.remove(rel);
  return { title: rel, body: [] };
}


