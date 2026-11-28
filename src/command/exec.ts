import { spawnSync } from "node:child_process";
import * as path from "node:path";
import { numberArg } from "../args.ts";
import { SPEC_BY_NAME } from "../directive/index.ts";
import { FlsError } from "../errors.ts";
import { Journal } from "../journal.ts";
import { loadIgnore } from "../paths.ts";
import { renderPlain } from "../report/plain.ts";
import type { Entry, ReportDoc } from "../report/segments.ts";
import { serialize } from "../script.ts";
import { quote } from "../text.ts";
import type { Args, Ctx, Io, Op, Report, Runner, Spec } from "../types.ts";
import { VERSION } from "../version.ts";
import { Workspace } from "../workspace.ts";

export const DEFAULT_MAX_SIZE = 1_048_576;
export const DEFAULT_MAX_EXPANDED = 2000;

export const realRunner: Runner = {
  capture: (cmd, args) => {
    const r = spawnSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return r.status === 0 ? r.stdout : null;
  },
  feed: (cmd, args, text) => spawnSync(cmd, args, { input: text, stdio: ["pipe", "ignore", "ignore"] }).status === 0,
  exec: (cmd, args, opts = {}) => {
    const r = spawnSync(cmd, args, {
      encoding: "utf8",
      cwd: opts.cwd,
      env: { ...process.env, ...opts.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    return {
      status: r.status,
      stdout: r.stdout ?? "",
      stderr: r.stderr ?? "",
    };
  },
};

export async function execute(ops: Op[], ctx: Ctx): Promise<Entry[]> {
  let blocked = false;
  const out: Entry[] = [];
  for (const op of ops) {
    const spec = SPEC_BY_NAME.get(op.name) as Spec;
    const kind = op.name.toUpperCase();
    const title = op.args.map(quote).join(" ");
    if (blocked && spec.writes) {
      out.push({ status: "SKIP", kind, title, body: [{ kind: "text", text: "    ignoré : une écriture ou une vérification précédente a échoué" }], code: "skipped" });
      continue;
    }
    try {
      const done = await spec.run(ctx, op);
      out.push({ status: "OK", kind, title: done.title, body: done.body, code: "" });
    } catch (e) {
      if (spec.writes || spec.guard) blocked = true;
      out.push({ status: "FAIL", kind, title, body: [{ kind: "text", text: `    ${(e as Error).message}` }], code: String((e as FlsError).code) });
    }
  }
  return out;
}

const count = (results: Entry[], status: Entry["status"]): number => results.filter((r) => r.status === status).length;

export async function execAndReport(args: Args, io: Io, ops: Op[], dry: boolean): Promise<Report> {
  const ws = new Workspace(io.cwd, numberArg(args, "max-size", DEFAULT_MAX_SIZE));
  const out = args.values.get("output");
  const journal = new Journal(io.cwd, DEFAULT_MAX_SIZE);
  const results = await execute(ops, {
    ws,
    journal,
    ignore: loadIgnore(ws, args.ignore),
    runner: io.runner === undefined ? realRunner : io.runner,
    env: io.env ?? {},
    output: out === undefined ? null : path.resolve(io.cwd, out),
  });
  const pending = ws.pending();
  const paths = [...pending.map((p) => p.rel), ...ws.newDirs().map((d) => `${d}/`)];
  const now = io.now();
  const id = io.newId(now);
  const footer = [
    `Résumé : ${count(results, "OK")} OK, ${count(results, "FAIL")} FAIL, ${count(results, "SKIP")} SKIP`,
    `${dry ? "Modifierait" : "Modifiés"} : ${paths.length === 0 ? "aucun" : paths.join(", ")}`,
  ];
  const journaled = !dry && paths.length > 0;
  if (journaled) footer.push("Annulable avec : fls undo");
  const header = `fls ${VERSION} | ${dry ? "dry-run" : `run ${id}`} | ${io.cwd} | ${now.toISOString()}`;
  const doc: ReportDoc = { header, entries: results, footer };
  const text = renderPlain(doc);
  if (journaled) journal.record(ws, { id, now, pending, script: serialize(ops), report: text });
  return { text, content: { kind: "report", doc }, remember: true, code: results.some((r) => r.status === "FAIL") ? 1 : 0 };
}
