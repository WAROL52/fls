import { FlsError } from "../errors.ts";
import { applyEditBlocks } from "../occurrence.ts";
import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op, Spec } from "../types.ts";
import { directive } from "./shared.ts";

function runEdit(ctx: Ctx, op: Op): Done {
  const rel = normalizeRel(op.args[0]);
  const original = ctx.ws.text(rel);
  const r = applyEditBlocks(original, op.edits, { all: op.opts.all === true });
  if (!r.ok) {
    if (r.reason === "not_found") {
      throw new FlsError("not_found", `bloc ${r.blockIndex + 1} : SEARCH introuvable dans ${rel} (${r.hint})`);
    }
    const where = r.lines.slice(0, 5).join(", ");
    throw new FlsError("ambiguous_match", `bloc ${r.blockIndex + 1} : SEARCH trouvé ${r.count} fois dans ${rel} (lignes ${where})`);
  }
  ctx.ws.write(rel, Buffer.from(r.text, "utf8"));
  return { title: `${rel} (${op.edits.length} bloc(s), +${r.added} -${r.removed})`, body: [{ kind: "diff", hunks: r.hunks }] };
}

export const edit: Spec = directive({
  name: "edit",
  summary: "remplace du texte existant ; chaque SEARCH doit être trouvé exactement une fois (ou partout avec --all)",
  usage: "@edit <fichier> [--all]  puis un ou plusieurs blocs <<<<<<< SEARCH / ======= / >>>>>>> REPLACE",
  block: "edit",
  writes: true,
  options: { all: "flag" },
  optionDocs: [
    "--all : remplace toutes les occurrences de chaque SEARCH (sans ambiguous_match)",
    "REPLACE vide : supprime le texte (et la ligne entière si SEARCH couvre des lignes complètes)",
  ],
  examples: [
    "@edit src/user.ts\n<<<<<<< SEARCH\n  return { id, name }\n=======\n  return { id, name, role: \"member\" }\n>>>>>>> REPLACE",
    "@edit src/user.ts --all\n<<<<<<< SEARCH\nconsole.log($x)\n=======\nlogger.info($x)\n>>>>>>> REPLACE",
  ],
  run: runEdit,
});
