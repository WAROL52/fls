import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";

export function runMove(ctx: Ctx, op: Op): Done {
  const from = normalizeRel(op.args[0]);
  const to = normalizeRel(op.args[1]);
  ctx.ws.move(from, to);
  return { title: `${from} -> ${to}`, body: [] };
}


