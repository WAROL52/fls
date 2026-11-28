import * as fs from "node:fs";
import * as path from "node:path";
import { renderPlain } from "../report/plain.ts";
import { textBody, type Entry, type ReportDoc } from "../report/segments.ts";
import { splitLines } from "../text.ts";
import type { Args, Io, Report } from "../types.ts";
import { VERSION } from "../version.ts";

const FLSIGNORE_TEMPLATE = [
  "# fls : motifs ignorés par @tree, @read (dossiers) et @grep.",
  "# .git/, node_modules/ et .fls/ sont toujours ignorés.",
  "dist/",
  "build/",
  "coverage/",
  "*.log",
  "",
].join("\n");

export async function cmdInit(_args: Args, io: Io): Promise<Report> {
  const ignoreFile = path.join(io.cwd, ".flsignore");
  const created = !fs.existsSync(ignoreFile);
  if (created) fs.writeFileSync(ignoreFile, FLSIGNORE_TEMPLATE);
  const gitignore = path.join(io.cwd, ".gitignore");
  const before = fs.existsSync(gitignore) ? fs.readFileSync(gitignore, "utf8") : "";
  const has = splitLines(before).includes(".fls/");
  if (!has) fs.writeFileSync(gitignore, `${before}${before === "" || before.endsWith("\n") ? "" : "\n"}.fls/\n`);
  const entries: Entry[] = [
    { status: "OK", kind: "INIT", title: `.flsignore (${created ? "créé" : "déjà présent"})`, body: [], code: "" },
    { status: "OK", kind: "INIT", title: `.gitignore (${has ? "déjà à jour" : "mis à jour"})`, body: [], code: "" },
  ];
  const doc: ReportDoc = { header: `fls ${VERSION} | init | ${io.cwd} | ${io.now().toISOString()}`, entries, footer: ["Résumé : 2 OK, 0 FAIL, 0 SKIP"] };
  return { text: renderPlain(doc), content: { kind: "report", doc }, code: 0 };
}
