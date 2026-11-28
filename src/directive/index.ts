// Table des directives, dans l'ordre d'affichage de `fls spec` et `fls help`.

import type { Manifest, Spec } from "../types.ts";
import { runAppend } from "./append.ts";
import { runCopy } from "./copy.ts";
import { runCreate } from "./create.ts";
import { runDelete } from "./delete.ts";
import { runEdit } from "./edit.ts";
import { runExpectContains, runExpectExists, runExpectMissing } from "./expect.ts";
import { runEditAst } from "./edit_ast.ts";
import { runFindAst } from "./find_ast.ts";
import { runGrep } from "./grep.ts";
import { runHistory } from "./history.ts";
import { runInsert } from "./insert.ts";
import {
  appendManifest,
  copyManifest,
  createManifest,
  deleteManifest,
  editAstManifest,
  editManifest,
  expectContainsManifest,
  expectExistsManifest,
  expectMissingManifest,
  findAstManifest,
  grepManifest,
  historyManifest,
  insertManifest,
  mkdirManifest,
  moveManifest,
  noteManifest,
  overwriteManifest,
  readManifest,
  statManifest,
  treeManifest,
  writeManifest,
} from "./manifest.ts";
import { runMkdir } from "./mkdir.ts";
import { runMove } from "./move.ts";
import { runNote } from "./note.ts";
import { runOverwrite } from "./overwrite.ts";
import { runRead } from "./read.ts";
import { runStat } from "./stat.ts";
import { runTree } from "./tree.ts";
import { runWrite } from "./write.ts";

const spec = (manifest: Manifest, run: Spec["run"]): Spec => ({ ...manifest, run });

export const DIRECTIVES: Spec[] = [
  spec(treeManifest, runTree),
  spec(readManifest, runRead),
  spec(grepManifest, runGrep),
  spec(findAstManifest, runFindAst),
  spec(statManifest, runStat),
  spec(historyManifest, runHistory),
  spec(noteManifest, runNote),
  spec(expectExistsManifest, runExpectExists),
  spec(expectMissingManifest, runExpectMissing),
  spec(expectContainsManifest, runExpectContains),
  spec(editManifest, runEdit),
  spec(editAstManifest, runEditAst),
  spec(insertManifest, runInsert),
  spec(createManifest, runCreate),
  spec(overwriteManifest, runOverwrite),
  spec(writeManifest, runWrite),
  spec(appendManifest, runAppend),
  spec(mkdirManifest, runMkdir),
  spec(copyManifest, runCopy),
  spec(deleteManifest, runDelete),
  spec(moveManifest, runMove),
];

export const SPEC_BY_NAME: Map<string, Spec> = new Map(DIRECTIVES.map((d) => [d.name, d]));
