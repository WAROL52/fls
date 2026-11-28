import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op, Spec } from "../types.ts";
import { searchAst } from "./ast.ts";
import { directive, intOpt } from "./shared.ts";

function runFindAst(ctx: Ctx, op: Op): Done {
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

export const findAst: Spec = directive({
  name: "find_ast",
  summary: "cherche un motif structurel (AST) avec ast-grep",
  usage: '@find_ast "<motif>" [chemin] [--lang ts] [--context N]',
  options: { lang: "value", context: "value" },
  positional: [1, 2],
  optionDocs: [
    "--lang <langage> : ts, tsx, js, jsx, html… (obligatoire pour un dossier ; auto = déduction par fichier, injections HTML)",
    "--context N : lignes de contexte autour de chaque correspondance",
  ],
  examples: ['@find_ast "console.log($ARG)" src --lang ts', '@find_ast "useEffect($$$ARGS)" src --lang tsx --context 2'],
  run: runFindAst,
});
