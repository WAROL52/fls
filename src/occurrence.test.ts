import { describe, expect, it } from "vitest";
import { applyEditBlocks, insertAtSearchAnchor } from "./occurrence.ts";

describe("applyEditBlocks", () => {
  it("remplace une occurrence unique et produit un hunk", () => {
    const r = applyEditBlocks("a\nb\nc\n", [{ search: "b", replace: "B" }], { all: false });
    expect(r).toEqual({
      ok: true,
      text: "a\nB\nc\n",
      added: 1,
      removed: 1,
      hunks: [{ block: 1, line: 2, removed: ["b"], added: ["B"] }],
    });
  });

  it("applique les blocs séquentiellement", () => {
    const r = applyEditBlocks("a\nb\n", [{ search: "a", replace: "b" }, { search: "b\nb", replace: "c" }], { all: false });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.text).toBe("c\n");
  });

  it("--all remplace toutes les occurrences non chevauchantes par bloc", () => {
    const r = applyEditBlocks("x x x", [{ search: "x", replace: "y" }], { all: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.text).toBe("y y y");
      expect(r.hunks).toHaveLength(3);
      expect(r.hunks.every((h) => h.block === 1)).toBe(true);
    }
  });

  it("supprime la ligne entière quand REPLACE est vide sur ligne complète", () => {
    const r = applyEditBlocks("a\nb\nc\n", [{ search: "b\n", replace: "" }], { all: false });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.text).toBe("a\nc\n");
  });

  it("préserve CRLF", () => {
    const r = applyEditBlocks("a\r\nb\r\n", [{ search: "b", replace: "B" }], { all: false });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.text).toBe("a\r\nB\r\n");
  });

  it("not_found retourne blockIndex et hint", () => {
    const r = applyEditBlocks("hello\nworld\n", [{ search: "zzz", replace: "x" }], { all: false });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("not_found");
      if (r.reason === "not_found") {
        expect(r.blockIndex).toBe(0);
        expect(r.hint).toContain("aucune ligne proche");
      }
    }
  });

  it("not_found donne une ligne proche quand possible", () => {
    const r = applyEditBlocks("function hello() {}\n", [{ search: "function hallo() {}", replace: "x" }], { all: false });
    expect(r.ok).toBe(false);
    if (!r.ok && r.reason === "not_found") expect(r.hint).toContain("ligne la plus proche (l.1)");
  });

  it("ambiguous sans --all retourne count et lines", () => {
    const r = applyEditBlocks("a\na\na\n", [{ search: "a", replace: "b" }], { all: false });
    expect(r).toEqual({ ok: false, reason: "ambiguous", blockIndex: 0, count: 3, lines: [1, 2, 3] });
  });
});

describe("insertAtSearchAnchor", () => {
  it("insère avant l'ancre", () => {
    const r = insertAtSearchAnchor("abc\n", "b", "X", { before: true, all: false });
    expect(r).toEqual({ ok: true, text: "aXbc\n", hunks: [{ block: 1, line: 1, removed: [], added: ["X"] }] });
  });

  it("insère après l'ancre", () => {
    const r = insertAtSearchAnchor("abc\n", "b", "X", { before: false, all: false });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.text).toBe("abXc\n");
  });

  it("--all insère à chaque occurrence sur les positions originales", () => {
    const r = insertAtSearchAnchor("b1\nb2\n", "b", "X", { before: true, all: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.text).toBe("Xb1\nXb2\n");
      expect(r.hunks).toHaveLength(2);
    }
  });

  it("normalise CRLF", () => {
    const r = insertAtSearchAnchor("a\r\nb\r\n", "b", "X\n", { before: true, all: false });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.text).toBe("a\r\nX\r\nb\r\n");
  });

  it("retourne empty_anchor pour ancre vide", () => {
    expect(insertAtSearchAnchor("a", "", "X", { before: true, all: false })).toEqual({ ok: false, reason: "empty_anchor" });
  });

  it("retourne not_found", () => {
    expect(insertAtSearchAnchor("a", "z", "X", { before: true, all: false })).toEqual({ ok: false, reason: "not_found" });
  });

  it("retourne ambiguous avec count et lines", () => {
    expect(insertAtSearchAnchor("x\nx\n", "x", "Y", { before: true, all: false })).toEqual({ ok: false, reason: "ambiguous", count: 2, lines: [1, 2] });
  });
});
