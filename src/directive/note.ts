import type { Ctx, Done, Op } from "../types.ts";

export function runNote(_ctx: Ctx, op: Op): Done {
  return { title: op.args[0], body: [] };
}
