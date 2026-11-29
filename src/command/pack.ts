import * as path from "node:path";
import { numberArg } from "../args.ts";
import { collectFiles, type Walk } from "../directive/shared.ts";
import { FlsError } from "../errors.ts";
import { loadIgnore, normalizeRel } from "../paths.ts";
import { splitLines } from "../text.ts";
import type { Args, Io, Report } from "../types.ts";
import { Workspace } from "../workspace.ts";
import { DEFAULT_MAX_SIZE } from "./exec.ts";
import { quickPaths } from "./quick.ts";

type Format = "md" | "xml" | "plain";

interface PackedFile {
  path: string;
  kind: "file" | "omitted";
  text?: string;
  lines?: number;
  chars?: number;
  code?: string;
}

interface PackResult {
  files: PackedFile[];
  tree: string;
}

const FORMATS: Format[] = ["md", "xml", "plain"];

function getFormat(args: Args): Format {
  const raw = args.values.get("format") ?? "md";
  if (FORMATS.includes(raw as Format)) return raw as Format;
  throw new FlsError("usage_error", `--format attend md, xml ou plain (reçu : ${raw})`);
}

function approxTokens(chars: number): number {
  return Math.ceil(chars / 4);
}

function langFor(rel: string): string {
  const ext = path.posix.extname(rel).toLowerCase();
  const map: Record<string, string> = {
    ".ts": "ts", ".tsx": "tsx", ".js": "js", ".jsx": "jsx", ".mjs": "js", ".cjs": "js",
    ".json": "json", ".md": "md", ".css": "css", ".html": "html", ".htm": "html",
    ".yml": "yaml", ".yaml": "yaml", ".sh": "bash", ".py": "py", ".rs": "rs",
    ".go": "go", ".java": "java", ".c": "c", ".h": "c", ".cpp": "cpp", ".hpp": "cpp",
    ".sql": "sql", ".xml": "xml", ".toml": "toml", ".txt": "", ".svg": "xml",
  };
  return map[ext] ?? "";
}

function xmlEscape(s: string): string {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function treeForPaths(paths: string[]): string {
  interface Node { name: string; children: Map<string, Node>; file: boolean }
  const root: Node = { name: "", children: new Map(), file: false };
  for (const rel of paths) {
    const parts = rel.split("/").filter((p) => p !== "");
    let cur = root;
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const last = i === parts.length - 1;
      let child = cur.children.get(name);
      if (child === undefined) {
        child = { name, children: new Map(), file: last };
        cur.children.set(name, child);
      }
      if (last) child.file = true;
      cur = child;
    }
  }
  const lines: string[] = [];
  const walk = (node: Node, prefix: string): void => {
    const items = [...node.children.values()].sort((a, b) => {
      if (a.file !== b.file) return a.file ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
    items.forEach((item, i) => {
      const last = i === items.length - 1;
      lines.push(`${prefix}${last ? "└── " : "├── "}${item.name}${item.file ? "" : "/"}`);
      if (!item.file) walk(item, prefix + (last ? "    " : "│   "));
    });
  };
  walk(root, "");
  return lines.join("\n");
}

function readPacked(ws: Workspace, rel: string, explicit: boolean): PackedFile {
  const kind = ws.kind(rel);
  /* v8 ignore start -- collectPack valide les cas explicites/courses */
  if (kind === null) {
    if (explicit) throw new FlsError("not_found", `introuvable : ${rel}`);
    return { path: rel, kind: "omitted", code: "not_found" };
  }
  if (kind === "dir") {
    if (explicit) throw new FlsError("is_directory", `${rel} est un dossier (pack attend des fichiers ou un dossier à parcourir)`);
    return { path: rel, kind: "omitted", code: "is_directory" };
  }
  /* v8 ignore stop */
  if (kind === "link") {
    /* v8 ignore next -- collectPack valide les symlinks explicites */
    if (explicit) throw new FlsError("symlink", `${rel} est un lien symbolique (non suivi)`);
    return { path: rel, kind: "omitted", code: "symlink" };
  }
  try {
    const text = ws.text(rel);
    return { path: rel, kind: "file", text, lines: splitLines(text).length, chars: text.length };
  } catch (e) {
    /* v8 ignore next -- FlsError.code toujours défini */
    const code = String((e as FlsError).code ?? "unreadable");
    if (explicit) throw e;
    return { path: rel, kind: "omitted", code };
  }
}

function collectPack(ctx: Walk, inputs: string[]): PackResult {
  const seen = new Set<string>();
  const files: PackedFile[] = [];
  const add = (rel: string, explicit: boolean): void => {
    if (seen.has(rel)) return;
    seen.add(rel);
    files.push(readPacked(ctx.ws, rel, explicit));
  };

  for (const raw of inputs) {
    const rel = normalizeRel(raw);
    const kind = ctx.ws.kind(rel);
    if (kind === null) throw new FlsError("not_found", `introuvable : ${raw}`);
    if (kind === "link") throw new FlsError("symlink", `${raw} est un lien symbolique (non suivi)`);
    if (kind === "dir") {
      for (const f of collectFiles(ctx, rel)) add(f, false);
    } else {
      add(rel, true);
    }
  }

  files.sort((a, b) => a.path.localeCompare(b.path));
  const included = files.map((f) => f.path);
  return { files, tree: treeForPaths(included) };
}

function renderMd(result: PackResult): string {
  const included = result.files.filter((f) => f.kind === "file");
  const omitted = result.files.filter((f) => f.kind === "omitted");
  const chars = included.reduce((s, f) => s + f.chars!, 0);
  const lines = included.reduce((s, f) => s + f.lines!, 0);
  const out: string[] = [];
  out.push("# Pack");
  out.push("");
  out.push(`- Fichiers : ${included.length}`);
  out.push(`- Omis : ${omitted.length}`);
  out.push(`- Lignes : ${lines}`);
  out.push(`- Caractères : ${chars}`);
  out.push(`- ~Tokens : ${approxTokens(chars)} (approx, chars/4)`);
  out.push("");
  out.push("## Tree");
  out.push("");
  out.push("```text");
  out.push(result.tree === "" ? "(vide)" : result.tree);
  out.push("```");
  out.push("");
  out.push("## Files");
  out.push("");
  for (const f of result.files) {
    out.push(`### ${f.path}`);
    out.push("");
    if (f.kind === "omitted") {
      out.push(`[omis : ${f.code}]`);
      out.push("");
      continue;
    }
    const lang = langFor(f.path);
    const body = f.text!;
    out.push(`\`\`\`${lang}\n${body}${body.endsWith("\n") || body === "" ? "" : "\n"}\`\`\``);
    out.push("");
  }
  if (result.files.length === 0) out.push("(aucun fichier)\n");
  return out.join("\n");
}

function renderPlain(result: PackResult): string {
  const included = result.files.filter((f) => f.kind === "file");
  const omitted = result.files.filter((f) => f.kind === "omitted");
  const chars = included.reduce((s, f) => s + f.chars!, 0);
  const lines = included.reduce((s, f) => s + f.lines!, 0);
  const out: string[] = [];
  out.push("=== PACK ===");
  out.push(`Fichiers: ${included.length}`);
  out.push(`Omis: ${omitted.length}`);
  out.push(`Lignes: ${lines}`);
  out.push(`Caracteres: ${chars}`);
  out.push(`~Tokens: ${approxTokens(chars)} (approx, chars/4)`);
  out.push("");
  out.push("=== TREE ===");
  out.push(result.tree === "" ? "(vide)" : result.tree);
  out.push("");
  for (const f of result.files) {
    out.push(`=== FILE: ${f.path} ===`);
    if (f.kind === "omitted") {
      out.push(`[omis : ${f.code}]`);
    } else {
      const body = f.text!;
      out.push(body.endsWith("\n") ? body.slice(0, -1) : body);
    }
    out.push(`=== END FILE: ${f.path} ===`);
    out.push("");
  }
  if (result.files.length === 0) out.push("(aucun fichier)\n");
  return out.join("\n");
}

function renderXml(result: PackResult): string {
  const included = result.files.filter((f) => f.kind === "file");
  const omitted = result.files.filter((f) => f.kind === "omitted");
  const chars = included.reduce((s, f) => s + f.chars!, 0);
  const lines = included.reduce((s, f) => s + f.lines!, 0);
  const out: string[] = [];
  out.push("<pack>");
  out.push(`  <summary files="${included.length}" omitted="${omitted.length}" lines="${lines}" chars="${chars}" approxTokens="${approxTokens(chars)}" />`);
  out.push("  <tree>");
  out.push(`    ${xmlEscape(result.tree === "" ? "(vide)" : result.tree).split("\n").join("\n    ")}`);
  out.push("  </tree>");
  out.push("  <files>");
  for (const f of result.files) {
    if (f.kind === "omitted") {
      out.push(`    <file path="${xmlEscape(f.path)}" omitted="${xmlEscape(f.code!)}" />`);
    } else {
      const body = f.text!;
      out.push(`    <file path="${xmlEscape(f.path)}">`);
      out.push(xmlEscape(body.endsWith("\n") ? body.slice(0, -1) : body));
      out.push("    </file>");
    }
  }
  out.push("  </files>");
  out.push("</pack>");
  out.push("");
  return out.join("\n");
}

export async function cmdPack(args: Args, io: Io): Promise<Report> {
  const format = getFormat(args);
  const maxSize = numberArg(args, "max-size", DEFAULT_MAX_SIZE);
  const paths = quickPaths(args, io);
  if (paths.length === 0) paths.push(".");
  const ws = new Workspace(io.cwd, maxSize);
  const ignore = loadIgnore(ws, args.ignore);
  const result = collectPack({ ws, ignore }, paths);
  const text = format === "md" ? renderMd(result) : format === "xml" ? renderXml(result) : renderPlain(result);
  return { text, code: 0 };
}
