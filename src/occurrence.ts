import type { Hunk } from "./report/segments.ts";
import { blockLines, lineAt, splitLines } from "./text.ts";

export type EditBlock = { search: string; replace: string };

export type EditBlocksResult =
  | { ok: true; text: string; hunks: Hunk[]; added: number; removed: number }
  | { ok: false; reason: "not_found"; blockIndex: number; hint: string }
  | { ok: false; reason: "ambiguous"; blockIndex: number; count: number; lines: number[] };

export type InsertAnchorResult =
  | { ok: true; text: string; hunks: Hunk[] }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "ambiguous"; count: number; lines: number[] }
  | { ok: false; reason: "empty_anchor" };

const eolOf = (text: string): string => (text.includes("\r\n") ? "\r\n" : "\n");

function findAll(hay: string, needle: string): number[] {
  const found: number[] = [];
  for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) found.push(i);
  return found;
}

const bigrams = (s: string): Set<string> => new Set(Array.from({ length: Math.max(s.length - 1, 0) }, (_, i) => s.slice(i, i + 2)));

function dice(a: string, b: string): number {
  const x = bigrams(a);
  const y = bigrams(b);
  if (x.size + y.size === 0) return 0;
  let common = 0;
  for (const g of x) if (y.has(g)) common += 1;
  return (2 * common) / (x.size + y.size);
}

function closestHint(content: string, search: string): string {
  const target = search.split("\n")[0].trim();
  const lines = splitLines(content);
  let best = { score: 0, n: 0 };
  lines.forEach((l, i) => {
    const score = dice(target, l.trim());
    if (score > best.score) best = { score, n: i + 1 };
  });
  return best.score > 0 ? `ligne la plus proche (l.${best.n}) : ${JSON.stringify(lines[best.n - 1].trim())}` : "aucune ligne proche";
}

export function applyEditBlocks(text: string, edits: readonly EditBlock[], opts: { all: boolean }): EditBlocksResult {
  const eol = eolOf(text);
  let current = text;
  let added = 0;
  let removed = 0;
  const hunks: Hunk[] = [];
  for (let n = 0; n < edits.length; n++) {
    const ed = edits[n];
    const search = ed.search.replaceAll("\n", eol);
    const found = findAll(current, search);
    if (found.length === 0) {
      return { ok: false, reason: "not_found", blockIndex: n, hint: closestHint(current, ed.search) };
    }
    if (!opts.all && found.length > 1) {
      return { ok: false, reason: "ambiguous", blockIndex: n, count: found.length, lines: found.map((p) => lineAt(current, p)) };
    }
    const replacement = ed.replace.replaceAll("\n", eol);
    const gone = blockLines(ed.search);
    const come = blockLines(ed.replace);
    let next = "";
    let cursor = 0;
    for (const at of found) {
      let end = at + search.length;
      if (replacement === "" && (at === 0 || current[at - 1] === "\n") && current.startsWith(eol, end)) end += eol.length;
      next += current.slice(cursor, at) + replacement;
      cursor = end;
      removed += gone.length;
      added += come.length;
      hunks.push({ block: n + 1, line: lineAt(current, at), removed: gone, added: come });
    }
    next += current.slice(cursor);
    current = next;
  }
  return { ok: true, text: current, hunks, added, removed };
}

export function insertAtSearchAnchor(
  text: string,
  anchor: string,
  content: string,
  opts: { before: boolean; all: boolean },
): InsertAnchorResult {
  const eol = eolOf(text);
  const needle = anchor.replaceAll("\n", eol);
  if (needle === "") return { ok: false, reason: "empty_anchor" };
  const found = findAll(text, needle);
  if (found.length === 0) return { ok: false, reason: "not_found" };
  if (!opts.all && found.length > 1) {
    return { ok: false, reason: "ambiguous", count: found.length, lines: found.map((p) => lineAt(text, p)) };
  }
  const ins = content.replaceAll("\n", eol);
  const added = splitLines(content);
  let out = "";
  let cursor = 0;
  const hunks: Hunk[] = [];
  for (const at of found) {
    const pos = opts.before ? at : at + needle.length;
    out += text.slice(cursor, pos) + ins;
    cursor = pos;
    hunks.push({ block: 1, line: lineAt(text, pos), removed: [], added });
  }
  out += text.slice(cursor);
  return { ok: true, text: out, hunks };
}
