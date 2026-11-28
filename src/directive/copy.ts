import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";

export function runCopy(ctx: Ctx, op: Op): Done {
  const from = normalizeRel(op.args[0]);
  const to = normalizeRel(op.args[1]);
  ctx.ws.copy(from, to);
  return { title: `${from} -> ${to}`, body: [] };
}


