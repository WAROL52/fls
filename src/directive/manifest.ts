import type { Manifest } from "../types.ts";

const CONTENT_EXAMPLE = (name: string): string =>
  `@${name} src/roles.ts\n<<<<<<< CONTENT\nexport const ROLES = ["admin", "member"] as const\n>>>>>>> END`;

export const treeManifest: Manifest = {
  name: "tree",
  summary: "affiche l'arborescence d'un dossier (fichiers ignorés exclus)",
  usage: "@tree [dossier] [--depth N] [--dirs-only]",
  options: { depth: "value", "dirs-only": "flag" },
  aliases: {},
  positional: [0, 1],
  block: "none",
  writes: false,
  guard: false,
  optionDocs: ["--depth N : profondeur maximale (défaut : illimitée)", "--dirs-only : n'affiche que les dossiers"],
  examples: ["@tree src --depth 2"],
};

export const readManifest: Manifest = {
  name: "read",
  summary: "affiche un fichier, ou un dossier (arbre filtré puis contenus) ; --tree reproduit treecat",
  usage: "@read <chemin> [A-B] [--lines A-B] [--line-numbers] [--depth N] [--tree]",
  options: { lines: "value", "line-numbers": "flag", depth: "value", tree: "flag" },
  aliases: {},
  positional: [1, 2],
  block: "none",
  writes: false,
  guard: false,
  optionDocs: [
    "--lines A-B : plage de lignes (A, A-B ou A-) ; la forme positionnelle `@read f 1-30` est acceptée",
    "--line-numbers : préfixe chaque ligne de son numéro",
    "--depth N : profondeur de l'arbre quand le chemin est un dossier",
    "--tree : sortie brute façon treecat (aucun ignore, liens non suivis) ; incompatible avec les autres options",
  ],
  examples: ['@read src/user.ts\n@read "src/types/api client.ts" --lines 1-30 --line-numbers'],
};

export const grepManifest: Manifest = {
  name: "grep",
  summary: "cherche un texte littéral (ou une regex) dans un fichier ou un dossier",
  usage: '@grep "<texte>" [chemin] [--context N] [--regex] [--ignore-case]',
  options: { context: "value", regex: "flag", "ignore-case": "flag" },
  aliases: { "-C": "context" },
  positional: [1, 2],
  block: "none",
  writes: false,
  guard: false,
  optionDocs: ["--context N (ou -C N) : lignes de contexte autour de chaque correspondance", "--regex : le motif est une expression régulière", "--ignore-case : insensible à la casse"],
  examples: ['@grep "getUser" src --context 2'],
};

export const findAstManifest: Manifest = {
  name: "find_ast",
  summary: "cherche un motif structurel (AST) avec ast-grep",
  usage: '@find_ast "<motif>" [chemin] [--lang ts] [--context N]',
  options: { lang: "value", context: "value" },
  aliases: {},
  positional: [1, 2],
  block: "none",
  writes: false,
  guard: false,
  optionDocs: [
    "--lang <langage> : ts, tsx, js, jsx, html… (obligatoire pour un dossier ; auto = déduction par fichier, injections HTML)",
    "--context N : lignes de contexte autour de chaque correspondance",
  ],
  examples: ['@find_ast "console.log($ARG)" src --lang ts', '@find_ast "useEffect($$$ARGS)" src --lang tsx --context 2'],
};

export const statManifest: Manifest = {
  name: "stat",
  summary: "décrit un chemin : type, taille, lignes, droits et empreinte sha1 (sans date)",
  usage: "@stat <chemin>",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "none",
  writes: false,
  guard: false,
  optionDocs: [],
  examples: ["@stat src/user.ts"],
};

export const historyManifest: Manifest = {
  name: "history",
  summary: "liste les runs du Journal, les plus récents d'abord ; avec un chemin, ceux qui l'ont touché",
  usage: "@history [chemin] [--limit N]",
  options: { limit: "value" },
  aliases: {},
  positional: [0, 1],
  block: "none",
  writes: false,
  guard: false,
  optionDocs: ["--limit N : nombre de runs affichés (défaut 10)"],
  examples: ["@history src/user.ts --limit 5"],
};

export const noteManifest: Manifest = {
  name: "note",
  summary: "recopie un texte dans le rapport (pour annoter les étapes d'un script)",
  usage: '@note "<texte>"',
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "none",
  writes: false,
  guard: false,
  optionDocs: [],
  examples: ['@note "étape 1 : ajout du champ role"'],
};

export const expectExistsManifest: Manifest = {
  name: "expect_exists",
  summary: "vérifie qu'un chemin existe ; sinon FAIL et les écritures suivantes sont ignorées",
  usage: "@expect_exists <chemin>",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "none",
  writes: false,
  guard: true,
  optionDocs: [],
  examples: ["@expect_exists src/user.ts"],
};

export const expectMissingManifest: Manifest = {
  name: "expect_missing",
  summary: "vérifie qu'un chemin n'existe pas ; sinon FAIL et les écritures suivantes sont ignorées",
  usage: "@expect_missing <chemin>",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "none",
  writes: false,
  guard: true,
  optionDocs: [],
  examples: ["@expect_missing src/roles.ts"],
};

export const expectContainsManifest: Manifest = {
  name: "expect_contains",
  summary: "vérifie qu'un fichier contient un texte (au moins une fois, ou exactement N fois) ; sinon FAIL et les écritures suivantes sont ignorées",
  usage: '@expect_contains <fichier> "<texte>" [--regex] [--count N]',
  options: { regex: "flag", count: "value" },
  aliases: {},
  positional: [2, 2],
  block: "none",
  writes: false,
  guard: true,
  optionDocs: ["--regex : le motif est une expression régulière", "--count N : exactement N occurrences (toutes, même sur une même ligne) au lieu d'au moins une"],
  examples: ['@expect_contains src/user.ts "role: " --count 1'],
};

export const editManifest: Manifest = {
  name: "edit",
  summary: "remplace du texte existant ; chaque SEARCH doit être trouvé exactement une fois (ou partout avec --all)",
  usage: "@edit <fichier> [--all]  puis un ou plusieurs blocs <<<<<<< SEARCH / ======= / >>>>>>> REPLACE",
  options: { all: "flag" },
  aliases: {},
  positional: [1, 1],
  block: "edit",
  writes: true,
  guard: false,
  optionDocs: [
    "--all : remplace toutes les occurrences de chaque SEARCH (sans ambiguous_match)",
    "REPLACE vide : supprime le texte (et la ligne entière si SEARCH couvre des lignes complètes)",
  ],
  examples: [
    "@edit src/user.ts\n<<<<<<< SEARCH\n  return { id, name }\n=======\n  return { id, name, role: \"member\" }\n>>>>>>> REPLACE",
    "@edit src/user.ts --all\n<<<<<<< SEARCH\nconsole.log($x)\n=======\nlogger.info($x)\n>>>>>>> REPLACE",
  ],
};

export const editAstManifest: Manifest = {
  name: "edit_ast",
  summary: "remplace un motif structurel (AST) ; unique par défaut, --all ou --first",
  usage: '@edit_ast "<motif>" [chemin] [--lang ts] [--all|--first] [--rewrite "…"] puis un bloc <<<<<<< REWRITE / >>>>>>> END',
  options: { lang: "value", all: "flag", first: "flag", rewrite: "value" },
  aliases: {},
  positional: [1, 2],
  block: "rewrite",
  writes: true,
  guard: false,
  optionDocs: [
    "--lang <langage> : ts, tsx, js, jsx, html… (obligatoire pour un dossier ; auto = déduction par fichier, injections HTML)",
    "--all : applique tous les matches",
    "--first : applique seulement le premier",
    "--rewrite <texte> : remplacement inline (alternative au bloc REWRITE)",
  ],
  examples: [
    '@edit_ast "console.log($ARG)" src --lang ts --all\n<<<<<<< REWRITE\nlogger.info($ARG)\n>>>>>>> END',
    '@edit_ast "console.log($ARG)" src --lang ts --rewrite "logger.info($ARG)" --all',
  ],
};

export const insertManifest: Manifest = {
  name: "insert",
  summary: "insère du contenu à une position (ligne, colonne, fin de fichier, ou ancre SEARCH)",
  usage: "@insert <fichier> (--line N [--col C] [--after] | --eof | --before/--after <texte>) + bloc CONTENT",
  options: { line: "value", col: "value", after: "optvalue", before: "optvalue", eof: "flag", all: "flag" },
  aliases: {},
  positional: [1, 1],
  block: "insert",
  writes: true,
  guard: false,
  optionDocs: [
    "--line <N> : insère avant la ligne N (1-based) ; avec --after, insère après",
    "--col <C> : insère dans la ligne N à la colonne C (1-based, codepoints) ; exige --line",
    "--eof : insère en fin de fichier",
    '--before/--after "<texte>" : ancre SEARCH inline (unique par défaut)',
    "--before/--after + bloc SEARCH + bloc CONTENT : ancre SEARCH multi-ligne",
    "--all : applique à toutes les occurrences de l'ancre SEARCH",
  ],
  examples: [
    '@insert src/app.ts --line 1\n<<<<<<< CONTENT\nimport { x } from "./x"\n>>>>>>> END',
    '@insert src/app.ts --before "export default"\n<<<<<<< CONTENT\n// header\n>>>>>>> END',
  ],
};

export const createManifest: Manifest = {
  name: "create",
  summary: "crée un fichier ; échoue s'il existe déjà",
  usage: "@create <fichier>  puis un bloc <<<<<<< CONTENT / >>>>>>> END",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "content",
  writes: true,
  guard: false,
  optionDocs: [],
  examples: [CONTENT_EXAMPLE("create")],
};

export const overwriteManifest: Manifest = {
  name: "overwrite",
  summary: "remplace tout le contenu d'un fichier existant ; échoue s'il n'existe pas",
  usage: "@overwrite <fichier>  puis un bloc <<<<<<< CONTENT / >>>>>>> END",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "content",
  writes: true,
  guard: false,
  optionDocs: [],
  examples: [CONTENT_EXAMPLE("overwrite")],
};

export const writeManifest: Manifest = {
  name: "write",
  summary: "crée ou remplace un fichier, sans condition",
  usage: "@write <fichier>  puis un bloc <<<<<<< CONTENT / >>>>>>> END",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "content",
  writes: true,
  guard: false,
  optionDocs: [],
  examples: [CONTENT_EXAMPLE("write")],
};

export const appendManifest: Manifest = {
  name: "append",
  summary: "ajoute le bloc à la fin d'un fichier (le crée s'il n'existe pas)",
  usage: "@append <fichier>  puis un bloc <<<<<<< CONTENT / >>>>>>> END",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "content",
  writes: true,
  guard: false,
  optionDocs: [],
  examples: [CONTENT_EXAMPLE("append")],
};

export const mkdirManifest: Manifest = {
  name: "mkdir",
  summary: "crée un dossier, parents compris (sans effet s'il existe déjà) ; annulable avec undo s'il est resté vide",
  usage: "@mkdir <dossier>",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "none",
  writes: true,
  guard: false,
  optionDocs: [],
  examples: ["@mkdir apps/web/src/hooks"],
};

export const copyManifest: Manifest = {
  name: "copy",
  summary: "copie un fichier (droits conservés) ; échoue si la destination existe",
  usage: "@copy <source> <destination>",
  options: {},
  aliases: {},
  positional: [2, 2],
  block: "none",
  writes: true,
  guard: false,
  optionDocs: [],
  examples: ["@copy src/user.ts src/user.backup.ts"],
};

export const deleteManifest: Manifest = {
  name: "delete",
  summary: "supprime un fichier (les dossiers ne sont pas gérés en v1)",
  usage: "@delete <fichier>",
  options: {},
  aliases: {},
  positional: [1, 1],
  block: "none",
  writes: true,
  guard: false,
  optionDocs: [],
  examples: ["@delete src/old-user.ts"],
};

export const moveManifest: Manifest = {
  name: "move",
  summary: "déplace ou renomme un fichier ; échoue si la destination existe",
  usage: "@move <source> <destination>",
  options: {},
  aliases: {},
  positional: [2, 2],
  block: "none",
  writes: true,
  guard: false,
  optionDocs: [],
  examples: ["@move src/helpers.ts src/utils/helpers.ts"],
};

export const MANIFESTS: Manifest[] = [
  treeManifest,
  readManifest,
  grepManifest,
  findAstManifest,
  statManifest,
  historyManifest,
  noteManifest,
  expectExistsManifest,
  expectMissingManifest,
  expectContainsManifest,
  editManifest,
  editAstManifest,
  insertManifest,
  createManifest,
  overwriteManifest,
  writeManifest,
  appendManifest,
  mkdirManifest,
  copyManifest,
  deleteManifest,
  moveManifest,
];

export const MANIFEST_BY_NAME: Map<string, Manifest> = new Map(MANIFESTS.map((m) => [m.name, m]));
