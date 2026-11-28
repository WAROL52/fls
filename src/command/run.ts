import * as fs from "node:fs";
import * as path from "node:path";
import { numberArg } from "../args.ts";
import { FlsError } from "../errors.ts";
import { expandScript, isV2 } from "../expand/expand.ts";
import { loadIgnore } from "../paths.ts";
import { makeOp, parseScript, serialize, validateOps } from "../script.ts";
import type { Args, Io, Op, Report } from "../types.ts";
import { Workspace } from "../workspace.ts";
import { DEFAULT_MAX_EXPANDED, DEFAULT_MAX_SIZE, execAndReport } from "./exec.ts";

function scriptText(args: Args, io: Io): string {
  const file = args.values.get("file");
  if (file !== undefined) return fs.readFileSync(path.resolve(io.cwd, file), "utf8");
  if (args.flags.has("clip") || args.flags.has("clip-in")) return io.clipboard.read();
  if (io.stdinIsTTY) throw new FlsError("usage_error", "aucun script : utilise un heredoc (<<'FLS'), --file ou --clip");
  return io.readStdin();
}

export const hasScriptSource = (args: Args, io: Io): boolean =>
  args.values.has("file") || args.flags.has("clip") || args.flags.has("clip-in") || !io.stdinIsTTY;

/** `--set nom=valeur` : des variables de texte pour un script `@fls 2`. */
function setVars(sets: string[]): Record<string, string> {
  return Object.fromEntries(
    sets.map((s) => {
      const m = /^([A-Za-z_]\w*)=([\s\S]*)$/.exec(s);
      if (m === null) throw new FlsError("usage_error", `--set attend nom=valeur (reçu : ${s})`);
      return [m[1], m[2]];
    }),
  );
}

/** Le Script plat d'un script : tel quel en syntaxe v1, après expansion s'il commence par `@fls 2`. */
function loadOps(args: Args, io: Io): Op[] {
  const text = scriptText(args, io);
  if (!isV2(text)) {
    if (args.sets.length > 0 || args.values.has("max-expanded")) throw new FlsError("usage_error", "--set et --max-expanded n'ont de sens que pour un script qui commence par @fls 2");
    return parseScript(text);
  }
  const ws = new Workspace(io.cwd, numberArg(args, "max-size", DEFAULT_MAX_SIZE));
  return expandScript(text, { ws, ignore: loadIgnore(ws, args.ignore), vars: setVars(args.sets), maxExpanded: numberArg(args, "max-expanded", DEFAULT_MAX_EXPANDED) });
}

export async function cmdRun(args: Args, io: Io): Promise<Report> {
  const ops = loadOps(args, io);
  if (args.flags.has("tree")) for (const op of ops) if (op.name === "read") op.opts["tree"] = true;
  validateOps(ops);
  return execAndReport(args, io, ops, args.flags.has("dry-run"));
}

export async function cmdExpand(args: Args, io: Io): Promise<Report> {
  const ops = loadOps(args, io);
  validateOps(ops);
  return { text: serialize(ops), code: 0 };
}
