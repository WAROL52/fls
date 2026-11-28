import { textBody } from "../report/segments.ts";
import { FlsError } from "../errors.ts";
import { normalizeRel } from "../paths.ts";
import type { Ctx, Done, Op } from "../types.ts";
import type { Workspace } from "../workspace.ts";
import { intOpt, treeLines } from "./shared.ts";

function requireDir(ws: Workspace, rel: string): void {
  const k = ws.kind(rel);
  if (k === null) throw new FlsError("not_found", `introuvable : ${rel}`);
  if (k !== "dir") throw new FlsError("not_a_directory", `${rel} n'est pas un dossier`);
}

export function runTree(ctx: Ctx, op: Op): Done {
  const rel = normalizeRel(op.args[0] ?? ".");
  requireDir(ctx.ws, rel);
  const label = rel === "" ? "." : rel;
  const lines = treeLines(ctx, rel, intOpt(op, "depth", Infinity), op.opts["dirs-only"] === true, "");
  return { title: label, body: textBody([`${label}/`, ...lines].join("\n")) };
}
