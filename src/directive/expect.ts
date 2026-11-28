// Vérifications : constatent un fait sur l'état simulé. Un échec bloque les écritures suivantes
// (SKIP) sans rien annuler : après des écritures déjà faites, `fls undo` revient en arrière.

import { FlsError } from "../errors.ts";
import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";
import { compileRegex, escapeAll, intOpt } from "./shared.ts";

const failed = (message: string): FlsError => new FlsError("expectation_failed", message);

const KIND_LABEL = { file: "fichier", dir: "dossier", link: "lien symbolique" };

export function runExpectExists(ctx: Ctx, op: Op): Done {
  const rel = normalizeRel(op.args[0]);
  if (ctx.ws.kind(rel) === null) throw failed(`attendu : ${rel} existe ; trouvé : absent`);
  return { title: rel, body: [] };
}

export function runExpectMissing(ctx: Ctx, op: Op): Done {
  const rel = normalizeRel(op.args[0]);
  const kind = ctx.ws.kind(rel);
  if (kind !== null) throw failed(`attendu : ${rel} absent ; trouvé : ${KIND_LABEL[kind]}`);
  return { title: rel, body: [] };
}

const MAX_LISTED = 10;

export function runExpectContains(ctx: Ctx, op: Op): Done {
  const rel = normalizeRel(op.args[0]);
  const needle = op.args[1];
  if (needle === "") throw new FlsError("invalid_argument", "le texte cherché est vide");
  const re = compileRegex(op.opts["regex"] === true ? needle : escapeAll(needle), "g");
  const text = ctx.ws.text(rel);
  const wanted = op.opts["count"] === undefined ? null : intOpt(op, "count", 0);
  const lines = [...text.matchAll(re)].map((m) => text.slice(0, m.index).split("\n").length);
  const found = lines.length;
  if (wanted === null ? found === 0 : found !== wanted) {
    const where = found === 0 ? "" : ` (lignes ${[...new Set(lines)].slice(0, MAX_LISTED).join(", ")}${new Set(lines).size > MAX_LISTED ? ", …" : ""})`;
    throw failed(`attendu : ${wanted === null ? "au moins 1" : wanted} occurrence(s) dans ${rel} ; trouvé : ${found}${where}`);
  }
  return { title: `${rel} ${JSON.stringify(needle)} (${found} occurrence(s))`, body: [] };
}


