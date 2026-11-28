import { normalizeRel } from "../paths.ts";
import { splitLines } from "../text.ts";
import type { Ctx, Done, Op } from "../types.ts";

export function runAppend(ctx: Ctx, op: Op): Done {
  const rel = normalizeRel(op.args[0]);
  const existing = ctx.ws.kind(rel) === null ? "" : ctx.ws.text(rel);
  const glue = existing === "" || existing.endsWith("\n") ? "" : "\n";
  ctx.ws.write(rel, Buffer.from(existing + glue + op.content, "utf8"));
  return { title: `${rel} (+${splitLines(op.content).length} lignes)`, body: [] };
}


