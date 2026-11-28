import { normalizeRel } from "../paths.ts";
import { range, splitLines } from "../text.ts";
import type { MatchRow } from "../report/segments.ts";
import type { Ctx, Done, Op } from "../types.ts";
import { collectFiles, compileRegex, escapeAll, intOpt } from "./shared.ts";

export function runGrep(ctx: Ctx, op: Op): Done {
  const needle = op.args[0];
  const rel = normalizeRel(op.args[1] ?? ".");
  const re = compileRegex(op.opts["regex"] === true ? needle : escapeAll(needle), op.opts["ignore-case"] === true ? "i" : "");
  const context = intOpt(op, "context", 0);
  const isDir = ctx.ws.kind(rel) === "dir";
  const rows: MatchRow[] = [];
  let hits = 0;
  let matchedFiles = 0;
  for (const f of isDir ? collectFiles(ctx, rel) : [rel]) {
    const text = isDir ? ctx.ws.tryText(f) : ctx.ws.text(f);
    if (text === null) continue;
    const lines = splitLines(text);
    const found = lines.flatMap((l, i) => (re.test(l) ? [i] : []));
    if (found.length === 0) continue;
    hits += found.length;
    matchedFiles += 1;
    const keep = new Set(found.flatMap((i) => range(Math.max(0, i - context), Math.min(lines.length - 1, i + context))));
    let prev = -2;
    for (const i of [...keep].sort((a, b) => a - b)) {
      if (rows.length > 0 && i !== prev + 1) rows.push({ type: "sep" });
      rows.push({ type: found.includes(i) ? "match" : "context", file: f, line: i + 1, text: lines[i] });
      prev = i;
    }
  }
  const where = rel === "" ? "." : rel;
  return { title: `"${needle}" dans ${where} (${hits} correspondance(s) dans ${matchedFiles} fichier(s))`, body: rows.length === 0 ? [] : [{ kind: "matches", pattern: needle, rows }] };
}
