import * as fs from "node:fs";
import * as path from "node:path";
import { FlsError } from "../errors.ts";
import { makeOp } from "../script.ts";
import { splitLines } from "../text.ts";
import { treeRel, treeText, walkTree, type TreeNode } from "../tree.ts";
import type { Args, Content, Io, Report } from "../types.ts";
import { Workspace } from "../workspace.ts";
import { DEFAULT_MAX_SIZE, execAndReport } from "./exec.ts";

export function quickPaths(args: Args, io: Io): string[] {
  const listFile = args.values.get("paths-from");
  const extra = listFile === undefined ? [] : splitLines(fs.readFileSync(path.resolve(io.cwd, listFile), "utf8")).filter((l) => l.trim() !== "");
  return [...args.positional, ...extra];
}

export async function cmdQuickRead(args: Args, io: Io): Promise<Report> {
  return execAndReport(args, io, quickPaths(args, io).map((p) => makeOp("read", [p])), false);
}

export type TreeRoot = { raw: Buffer; node: TreeNode } | null;

/** Rapport d'une lecture `--tree` : texte brut, octets exacts et racines en donnée (rendu stylé par `deliver`). */
export function treeReport(rendered: TreeRoot[], code: number): Report {
  const raw = Buffer.concat(rendered.map((r, i) => (i > 0 ? Buffer.concat([Buffer.from("\n"), r?.raw ?? Buffer.alloc(0)]) : (r?.raw ?? Buffer.alloc(0)))));
  const content: Content = { kind: "tree", roots: rendered.map((r) => (r === null ? null : r.node)) };
  return { text: raw.toString("utf8"), raw, content, code };
}

export async function cmdQuickTree(args: Args, io: Io): Promise<Report> {
  if (args.ignore.length > 0) throw new FlsError("usage_error", "--ignore n'a pas de sens avec --tree (aucun ignore)");
  if (args.values.has("max-size")) throw new FlsError("usage_error", "--max-size n'a pas de sens avec --tree (aucune limite de taille)");
  const listed = args.values.has("paths-from");
  const paths = quickPaths(args, io);
  if (paths.length === 0 && !listed) paths.push(".");
  const outputRaw = args.values.get("output");
  const output = outputRaw === undefined ? null : path.resolve(io.cwd, outputRaw);
  if (output !== null) fs.writeFileSync(output, "");
  const ws = new Workspace(io.cwd, DEFAULT_MAX_SIZE);
  const rendered: TreeRoot[] = [];
  let code = 0;
  for (const p of paths) {
    const label = p === "" ? "." : p;
    try {
      rendered.push(walkTree(ws, label, treeRel(p), output));
    } catch (e) {
      code = 1;
      const msg = `fls : ${[(e as FlsError).code, (e as Error).message].filter(Boolean).join(" : ")}`;
      io.err(`${msg}\n`);
      rendered.push(null);
    }
  }
  return { ...treeReport(rendered, code), remember: true };
}
