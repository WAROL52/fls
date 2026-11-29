#!/usr/bin/env node
/**
 * fls v1 — lire et modifier des fichiers en une seule commande, sans interaction.
 * Voir SPEC.md. Aucune dépendance hors Node.js (>= 22).
 *
 * Choix de conception pour tenir 100 % de couverture sans astuces :
 *  - toutes les E/S « de l'environnement » passent par `Io` (cwd, stdin, stdout, presse-papiers, horloge, id) ;
 *  - les directives et sous-commandes sont des tables, pas des chaînes de if/else ;
 *  - tout le travail se fait sur une surcouche en mémoire (`Workspace`) : le dry-run et l'exécution
 *    réelle partagent le même code, seul le « commit » final diffère ;
 *  - chaque directive vit dans src/directive/<nom>.ts et exporte sa `Spec` ;
 *  - seulement de la syntaxe TypeScript effaçable (pas d'enum ni de propriétés de paramètre),
 *    donc `node src/fls.ts` fonctionne directement.
 */
import { randomBytes } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { isatty } from "node:tty";
import { pathToFileURL } from "node:url";
import { cmdHelp, cmdSpec, buildSpec, helpText, usage } from "./command/docs.ts";
import { execute, execAndReport, realRunner } from "./command/exec.ts";
import { cmdInit } from "./command/init.ts";
import { cmdLast, cmdLog, cmdUndo } from "./command/maintenance.ts";
import { cmdPack } from "./command/pack.ts";
import { cmdQuickRead, cmdQuickTree } from "./command/quick.ts";
import { cmdExpand, cmdRun, hasScriptSource } from "./command/run.ts";
import { colorizeError, colorPlan } from "./color.ts";
import { FlsError, USAGE_CODES } from "./errors.ts";
import { deliver, destinationsFor } from "./output.ts";
import type { Args, Clipboard, Io, Report, Runner } from "./types.ts";
import { VERSION } from "./version.ts";

export { VERSION };
export { clipRegions, makeOp, parseScript, serialize, serializeOp } from "./script.ts";
export { execute, execAndReport, realRunner };
export { usage, helpText, buildSpec };

// ───────────────────────────── Presse-papiers ─────────────────────────────

const CLIP_TOOLS: Array<{ read: string[]; write: string[] }> = [
  { read: ["wl-paste", "--no-newline"], write: ["wl-copy"] },
  { read: ["xclip", "-selection", "clipboard", "-o"], write: ["xclip", "-selection", "clipboard"] },
  { read: ["xsel", "--clipboard", "--output"], write: ["xsel", "--clipboard", "--input"] },
  { read: ["pbpaste"], write: ["pbcopy"] },
  { read: ["powershell.exe", "-NoProfile", "-Command", "Get-Clipboard"], write: ["clip.exe"] },
];
const noClipboard = (): FlsError =>
  new FlsError("clipboard_unavailable", "aucun outil de presse-papiers (wl-paste/wl-copy, xclip, xsel, pbpaste/pbcopy, powershell.exe/clip.exe)");

export function createClipboard(runner: Runner): Clipboard {
  return {
    read() {
      for (const t of CLIP_TOOLS) {
        const out = runner.capture(t.read[0], t.read.slice(1));
        if (out !== null) return out;
      }
      throw noClipboard();
    },
    write(text) {
      if (!CLIP_TOOLS.some((t) => runner.feed(t.write[0], t.write.slice(1), text))) throw noClipboard();
    },
  };
}

// ───────────────────────────── Ligne de commande ─────────────────────────────

const GLOBAL: Record<string, "flag" | "value" | "list"> = {
  tree: "flag",
  color: "value",
  colored: "flag",
  "no-color": "flag",
  "dry-run": "flag",
  clip: "flag",
  "clip-in": "flag",
  "clip-out": "flag",
  force: "flag",
  help: "flag",
  version: "flag",
  file: "value",
  output: "value",
  "paths-from": "value",
  "max-size": "value",
  "max-output-chars": "value",
  format: "value",
  run: "value",
  "max-expanded": "value",
  ignore: "list",
  set: "list",
};
const SHORT: Record<string, string> = { "-h": "help" };

export function parseArgs(argv: string[]): Args {
  const args: Args = { positional: [], flags: new Set(), values: new Map(), ignore: [], sets: [] };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    const rawName = Object.hasOwn(SHORT, tok) ? SHORT[tok] : tok.startsWith("--") ? tok.slice(2) : null;
    if (rawName === null) {
      args.positional.push(tok);
      continue;
    }
    const eq = rawName.indexOf("=");
    const name = eq === -1 ? rawName : rawName.slice(0, eq);
    const inline = eq === -1 ? undefined : rawName.slice(eq + 1);
    const kind = Object.hasOwn(GLOBAL, name) ? GLOBAL[name] : undefined;
    if (kind === undefined) throw new FlsError("usage_error", `option inconnue : ${tok}`);
    if (kind === "flag") {
      if (inline !== undefined) throw new FlsError("usage_error", `--${name} n'attend pas de valeur`);
      args.flags.add(name);
      continue;
    }
    const val = inline ?? argv[++i];
    if (val === undefined) throw new FlsError("usage_error", `--${name} attend une valeur`);
    if (kind === "list") (name === "set" ? args.sets : args.ignore).push(val);
    else args.values.set(name, val);
  }
  return args;
}

const SUBCOMMANDS: Record<string, (args: Args, io: Io) => Promise<Report>> = {
  pack: cmdPack,
  expand: cmdExpand,
  undo: cmdUndo,
  log: cmdLog,
  last: cmdLast,
  spec: cmdSpec as (args: Args, io: Io) => Promise<Report>,
  help: cmdHelp as (args: Args, io: Io) => Promise<Report>,
  init: cmdInit,
};

export async function route(args: Args, io: Io): Promise<Report> {
  if (args.flags.has("help")) return { text: usage(), code: 0 };
  if (args.flags.has("version")) return { text: `fls ${VERSION}\n`, code: 0 };
  const [first, ...rest] = args.positional;
  if (first !== undefined && Object.hasOwn(SUBCOMMANDS, first)) return SUBCOMMANDS[first]({ ...args, positional: rest }, io);
  if (args.positional.length > 0 || args.values.has("paths-from")) {
    return args.flags.has("tree") ? cmdQuickTree(args, io) : cmdQuickRead(args, io);
  }
  if (args.flags.has("tree")) return hasScriptSource(args, io) ? cmdRun(args, io) : cmdQuickTree(args, io);
  // `fls` seul, sans aucune source de script : affiche l'usage plutôt qu'une erreur.
  if (!hasScriptSource(args, io)) return { text: usage(), code: 0 };
  return cmdRun(args, io);
}

export async function main(argv: string[], io: Io): Promise<number> {
  try {
    const args = parseArgs(argv);
    const report = await route(args, io);
    await deliver(report, destinationsFor(args, io), io);
    return report.code;
  } catch (e) {
    let msg = `fls : ${[(e as FlsError).code, (e as Error).message].filter(Boolean).join(" : ")}`;
    try {
      const args = parseArgs(argv);
      const plan = colorPlan(args, io);
      if (plan.stderr) msg = colorizeError(msg, plan);
    } catch {
      // ignore color failure on error path
    }
    io.err(`${msg}\n`);
    return USAGE_CODES.has(String((e as FlsError).code)) ? 2 : 1;
  }
}

// ───────────────────────────── Point d'entrée ─────────────────────────────

export function makeId(now: Date): string {
  const iso = now.toISOString();
  return `${iso.slice(0, 10).replaceAll("-", "")}-${iso.slice(11, 23).replace(/[:.]/g, "")}-${randomBytes(2).toString("hex")}`;
}

export function createRealIo(stdinFd: number): Io {
  return {
    cwd: process.cwd(),
    stdinIsTTY: isatty(stdinFd),
    stdoutIsTTY: isatty(1),
    stderrIsTTY: isatty(2),
    env: process.env,
    readStdin: () => fs.readFileSync(stdinFd, "utf8"),
    out: (text) => {
      process.stdout.write(text);
    },
    err: (text) => {
      process.stderr.write(text);
    },
    clipboard: createClipboard(realRunner),
    now: () => new Date(),
    newId: makeId,
    cacheDir: cacheDirFor(process.env, os.homedir()),
    columns: terminalColumns(isatty(1), process.stdout.columns),
  };
}

/** `$XDG_CACHE_HOME/fls`, sinon `~/.cache/fls`. */
export function cacheDirFor(env: Record<string, string | undefined>, home: string): string {
  const base = env.XDG_CACHE_HOME;
  return path.join(base !== undefined && base !== "" ? base : path.join(home, ".cache"), "fls");
}

/** Largeur utilisable du terminal : seulement si stdout est un terminal qui la connaît. */
export function terminalColumns(isTty: boolean, columns: number | undefined): number | undefined {
  return isTty && columns !== undefined && columns > 0 ? columns : undefined;
}

export function isEntry(argv1: string | undefined, metaUrl: string): boolean {
  if (argv1 === undefined) return false;
  // Dans un binaire bun compilé, argv[1] est un chemin virtuel (/$bunfs/...),
  // inexistant sur le disque : realpathSync échoue et on compare directement.
  let entry: string;
  try {
    entry = fs.realpathSync(argv1);
  } catch {
    entry = argv1;
  }
  return pathToFileURL(entry).href === metaUrl;
}
export function setExitCode(code: number): void {
  process.exitCode = code;
}
export async function startReal(argv: string[], io: Io, setExit: (code: number) => void): Promise<void> {
  setExit(await main(argv, io));
}
export function bootstrap(isMain: boolean, start: () => void): void {
  if (isMain) start();
}

bootstrap(isEntry(process.argv[1], import.meta.url), startReal.bind(null, process.argv.slice(2), createRealIo(0), setExitCode));

// ───────────────────────────── API publique (compatibilité) ─────────────────────────────

export { DIRECTIVES, SPEC_BY_NAME } from "./directive/index.ts";
export { ERROR_CODES, FlsError } from "./errors.ts";
export { compileIgnore, loadIgnore, normalizeRel } from "./paths.ts";
export { quote, splitLines, tokenize } from "./text.ts";
export type {
  Args,
  Clipboard,
  Ctx,
  Edit,
  FileState,
  Ignore,
  Io,
  Kind,
  Op,
  Pending,
  Report,
  Runner,
  Spec,
  Token,
} from "./types.ts";
export type { JournalEntry, RunMeta } from "./journal.ts";
export { loadLast, saveLast } from "./last.ts";
export { Workspace } from "./workspace.ts";
