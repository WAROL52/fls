import { DEFAULT_MAX_SIZE } from "./exec.ts";
import { treeReport } from "./quick.ts";
import { Journal } from "../journal.ts";
import { loadLast } from "../last.ts";
import { renderPlain } from "../report/plain.ts";
import { textBody, type Entry, type ReportDoc } from "../report/segments.ts";
import { treeText } from "../tree.ts";
import type { Args, Io, Report } from "../types.ts";
import { VERSION } from "../version.ts";

/** Réaffiche la dernière sortie (sans rien réexécuter), recolorée et repliée à la largeur actuelle du terminal. */
export async function cmdLast(_args: Args, io: Io): Promise<Report> {
  const snap = loadLast(io);
  if (snap.kind === "report") return { text: renderPlain(snap.doc), content: snap, code: 0 };
  return treeReport(snap.roots.map((r) => (r === null ? null : { raw: Buffer.from(treeText(r), "utf8"), node: r })), 0);
}

export async function cmdUndo(args: Args, io: Io): Promise<Report> {
  const { meta, removedDirs, keptDirs } = new Journal(io.cwd, DEFAULT_MAX_SIZE).undo(args.values.get("run"), args.flags.has("force"));
  const dirsNote = removedDirs.length === 0 ? "" : `, ${removedDirs.length} dossier(s) supprimé(s)`;
  const lines = [
    ...meta.files.map((f) => `    ${f.path}`),
    ...removedDirs.map((d) => `    ${d}/`),
    ...keptDirs.map((d) => `    ${d}/ conservé : il n'est pas vide`),
  ];
  const entry: Entry = {
    status: "OK",
    kind: "UNDO",
    title: `${meta.id} (${meta.files.length} fichier(s) restauré(s)${dirsNote})`,
    body: textBody(lines.join("\n")),
    code: "",
  };
  const now = io.now();
  const doc: ReportDoc = { header: `fls ${VERSION} | undo | ${io.cwd} | ${now.toISOString()}`, entries: [entry], footer: ["Résumé : 1 OK, 0 FAIL, 0 SKIP"] };
  return { text: renderPlain(doc), content: { kind: "report", doc }, code: 0 };
}

export async function cmdLog(args: Args, io: Io): Promise<Report> {
  const journal = new Journal(io.cwd, DEFAULT_MAX_SIZE);
  const id = args.values.get("run");
  if (id === undefined) {
    const lines = journal.list().map((m) => `${m.id}  ${m.date}  ${m.files.length} fichier(s)${m.dirs.length > 0 ? `, ${m.dirs.length} dossier(s)` : ""}${m.undone ? "  [annulé]" : ""}`);
    return { text: `${lines.length === 0 ? "Aucun run enregistré." : lines.join("\n")}\n`, code: 0 };
  }
  const { script, report } = journal.show(id);
  return { text: `=== script plat (${id}) ===\n${script}\n=== rapport ===\n${report}`, code: 0 };
}
