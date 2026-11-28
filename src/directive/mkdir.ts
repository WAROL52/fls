import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";

export function runMkdir(ctx: Ctx, op: Op): Done {
  const rel = normalizeRel(op.args[0]);
  const created = ctx.ws.mkdir(rel);
  return { title: `${rel === "" ? "." : rel}/ (${created ? "créé" : "existe déjà"})`, body: [] };
}


