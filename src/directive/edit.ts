import { FlsError } from "../errors.ts";
import { applyEditBlocks } from "../occurrence.ts";
import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";

export function runEdit(ctx: Ctx, op: Op): Done {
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


