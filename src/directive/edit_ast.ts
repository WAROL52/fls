import { FlsError } from "../errors.ts";
import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";
import { rewriteAst } from "./ast.ts";

export function runEditAst(ctx: Ctx, op: Op): Done {
  const inline = typeof op.opts.rewrite === "string" ? op.opts.rewrite : null;
  if (inline !== null && op.rewriteBlock === true) {
    throw new FlsError("invalid_argument", "@edit_ast : utilise --rewrite ou un bloc REWRITE, pas les deux");
  }
  const rewrite = inline ?? (op.rewriteBlock === true ? op.content : null);
  if (rewrite === null) throw new FlsError("invalid_argument", "@edit_ast : il faut --rewrite ou un bloc REWRITE");
  if (op.opts.all === true && op.opts.first === true) {
    throw new FlsError("invalid_argument", "@edit_ast : --all et --first sont exclusifs");
  }

  const path = op.args[1] ?? ".";
  const r = rewriteAst(ctx, {
    pattern: op.args[0],
    path,
    lang: typeof op.opts.lang === "string" ? op.opts.lang : undefined,
    rewrite,
    select: op.opts.all === true ? "all" : op.opts.first === true ? "first" : "unique",
  });
  const where = normalizeRel(path);
  const place = where === "" ? "." : where;
  if (r.hunks.length === 0) return { title: `"${op.args[0]}" dans ${place} (aucun changement)`, body: [] };
  return {
    title: `"${op.args[0]}" dans ${place} (${r.hunks.length} remplacement(s), ${r.files.length} fichier(s))`,
    body: [{ kind: "diff", hunks: r.hunks }],
  };
}


