import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";
import { searchAst } from "./ast.ts";
import { intOpt } from "./shared.ts";

export function runFindAst(ctx: Ctx, op: Op): Done {
  const path = op.args[1] ?? ".";
  const r = searchAst(ctx, {
    pattern: op.args[0],
    path,
    lang: typeof op.opts.lang === "string" ? op.opts.lang : undefined,
    context: intOpt(op, "context", 0),
  });
  const where = normalizeRel(path);
  const place = where === "" ? "." : where;
  return {
    title: `"${op.args[0]}" dans ${place} (${r.matchCount} correspondance(s) dans ${r.fileCount} fichier(s))`,
    body: r.rows.length === 0 ? [] : [{ kind: "matches", pattern: null, rows: r.rows }],
  };
}


