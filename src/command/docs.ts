import { DIRECTIVES, SPEC_BY_NAME } from "../directive/index.ts";
import { ERROR_CODES, FlsError } from "../errors.ts";
import { BUILTINS } from "../expand/builtins.ts";
import type { Args, Io, Report, Spec } from "../types.ts";
import { VERSION } from "../version.ts";

const GLOBAL_DOCS: string[] = [
  "--tree                  (lecture rapide ou script) sortie brute façon treecat",
  "--color <mode>          auto|always|never (défaut auto)",
  "--colored               alias de --color=always",
  "--no-color              alias de --color=never",
  "--dry-run               simule sans rien écrire",
  "--file <chemin>         lit le script dans un fichier",
  "--clip                  lit le script dans le presse-papiers ET copie le rapport",
  "--clip-in / --clip-out  un seul des deux sens",
  "--output <chemin>       écrit le rapport dans un fichier au lieu de l'afficher",
  "--paths-from <chemin>   (lecture rapide) chemins listés un par ligne dans un fichier",
  "--ignore <motif>        motif d'ignore supplémentaire (répétable)",
  "--max-size <octets>     taille maximale d'un fichier lu ou modifié (défaut 1048576)",
  "--max-output-chars <n>  taille maximale du rapport (défaut 200000)",
  "--format <fmt>          (pack) format de sortie : md|xml|plain (défaut md)",
  "--set <nom=valeur>      (script @fls 2) définit une variable de texte, répétable",
  "--max-expanded <n>      (script @fls 2) plafond de directives émises (défaut 2000)",
  "--run <id>              (undo, log) cible un run précis",
  "--force                 (undo) restaure même si des fichiers ont changé depuis",
  "-h, --help / --version",
];

export function usage(): string {
  return [
    "fls — lire et modifier des fichiers en une seule commande",
    "",
    "Usage :",
    "  fls <chemin...>              lecture rapide (arbre puis contenus)",
    "  fls --tree [chemin...]       sortie brute façon treecat (aucun ignore)",
    "  fls pack [chemin...]         emballe des fichiers en contexte LLM (md/xml/plain)",
    "  fls <<'FLS' ... FLS          script lu sur l'entrée standard",
    "  fls --file script.fls        script lu dans un fichier",
    "  fls --clip                   script lu dans le presse-papiers, rapport copié",
    "  fls expand                   affiche le script plat sans l'exécuter",
    "  fls --dry-run                simule les effets sans rien écrire",
    "  fls undo [--run <id>]        annule le dernier run (ou un run précis)",
    "  fls log [--run <id>]         liste les runs ou affiche le détail d'un run",
    "  fls last                     réaffiche la dernière sortie (sans réexécuter), à la largeur du terminal",
    "  fls spec                     référence complète de la syntaxe",
    "  fls help <directive>         aide d'une directive",
    "  fls init                     crée .flsignore et ajoute .fls/ au .gitignore",
    "",
    "Options :",
    ...GLOBAL_DOCS.map((d) => `  ${d}`),
    "",
  ].join("\n");
}

export function helpText(s: Spec): string {
  return [
    `@${s.name} — ${s.summary}`,
    `  Usage : ${s.usage}`,
    ...s.optionDocs.map((d) => `  ${d}`),
    "  Exemple :",
    ...s.examples.flatMap((e) => e.split("\n").map((l) => `    ${l}`)),
  ].join("\n");
}

const SPEC_INTRO = [
  "# Référence de la syntaxe fls (v1)",
  "",
  "Un script est une suite de directives, exécutées dans l'ordre.",
  "- une directive par ligne, qui commence par @ ; les lignes vides et celles qui commencent par # sont ignorées ;",
  '- arguments séparés par des espaces ; guillemets droits pour les espaces (\\" et \\\\ échappés) ;',
  "- options toujours en forme longue : --nom ou --nom valeur (seule exception : -C pour --context) ;",
  "- blocs littéraux (aucune interprétation) :",
  "    <<<<<<< SEARCH / ======= / >>>>>>> REPLACE   (un ou plusieurs, pour @edit)",
  "    <<<<<<< CONTENT / >>>>>>> END                (pour @create, @overwrite, @write, @append)",
  "- chemins relatifs au dossier courant ; absolus, `..` et liens symboliques sortants sont refusés ;",
  "- --tree (global) applique @read --tree à tous les reads ; --tree seul en lecture rapide produit la sortie brute ;",
  "- toutes les directives voient l'état simulé : un @read après un @edit montre le résultat ;",
  "- après un échec d'écriture ou de vérification (@expect_*), les écritures suivantes sont SKIP mais les lectures continuent ;",
  "- chaque @edit est atomique (tous ses blocs passent ou aucun) ; les écritures réussies sont appliquées.",
  "- les erreurs de forme de directive (options incompatibles, valeur/plage/regex invalide, ancre manquante…) sont détectées avant exécution : `usage_error`, code 2, rien n'est exécuté ; les erreurs dépendant du fichier/état restent des FAIL à l'exécution.",
  "- @find_ast/@edit_ast (ast-grep optionnel, >=0.51) : quand la structure compte (appels, JSX, imports, signatures) ; $ARG un nœud, $$$ARGS zéro ou plusieurs ; unique par défaut, --all/--first ; --lang obligatoire pour un dossier, auto/html pour injections ; lire le disque au début du run (ast_grep_stale si fichier déjà modifié). @grep/@edit pour le texte exact.",
  "",
  "Rapport : une entrée numérotée par directive (OK, FAIL ou SKIP), puis un résumé.",
  "Codes de sortie : 0 tout OK ; 1 au moins un FAIL ; 2 erreur de syntaxe, d'usage ou de forme (rien n'a été exécuté).",
].join("\n");

const V2_INTRO = [
  "## Syntaxe v2 (script qui commence par @fls 2)",
  "",
  "Un Script source est étendu AVANT toute exécution, sur l'état initial du disque, en un Script plat",
  "(la syntaxe v1) : `fls expand` l'affiche, le journal l'enregistre. Sans `@fls 2`, rien ne change.",
  "- `@fls 2` doit être la première ligne ; en zone clip : `#@fls 2` ;",
  "- `@let nom = expression`, `@for nom in expression … @end`, `@if expression … @elif … @else … @end` ;",
  "- `@def nom(a, b) … @end` définit une macro (premier niveau seulement) ; `@call nom(x, y)` l'émet ;",
  "  une macro ne peut appeler que des macros déjà définies (pas de récursion) et voit les variables globales ;",
  "- `{{ expression }}` s'interpole dans les arguments et les valeurs d'option (texte ou entier ; `\\{{` = `{{` littéral) ;",
  "- les blocs restent LITTÉRAUX ; un bloc interpolé s'ouvre par `<<<<<<< TEMPLATE` (@create, @overwrite, @write, @append)",
  "  ou `<<<<<<< SEARCH TEMPLATE` (@edit, SEARCH et REPLACE de ce bloc) ;",
  "- expressions : texte, entier, True/False, listes, dictionnaires ; + - * // % ; == != < <= > >= ; and or not ; in ;",
  "  `x[i]` ; `a if c else b` ; fonctions intégrées seulement (pas de méthodes, de lambda ni de compréhension) ;",
  "- forme `#@` : les lignes de contrôle y sont permises, pas les écritures (même émises par un `#@call`) ;",
  "- `--set nom=valeur` (texte, répétable), `--max-expanded n` (plafond de directives émises, défaut 2000) ;",
  "- une erreur d'expansion (`expansion_error`) ou de syntaxe : code de sortie 2, rien n'est exécuté.",
  "",
  "Fonctions intégrées (lecture seule, mêmes règles de confinement que les lectures) :",
  ...BUILTINS.map((b) => `  ${b.usage.padEnd(42)} ${b.doc}`),
].join("\n");

export function buildSpec(): string {
  const globals = ["## Options globales", ...GLOBAL_DOCS.map((d) => `  ${d}`)].join("\n");
  const errors = ["## Codes d'erreur", ...ERROR_CODES.map(([c, d]) => `  ${c.padEnd(22)} ${d}`)].join("\n");
  return `${[SPEC_INTRO, globals, "## Directives", ...DIRECTIVES.map(helpText), V2_INTRO, errors].join("\n\n")}\n`;
}

export const cmdSpec = async (_args: Args, _io: Io): Promise<Report> => ({ text: buildSpec(), code: 0 });

export async function cmdHelp(args: Args, _io: Io): Promise<Report> {
  const name = (args.positional[0] ?? "").replace(/^@/, "");
  if (name === "") return { text: `Directives : ${DIRECTIVES.map((d) => `@${d.name}`).join(", ")}\nDétail : fls help <directive>\n`, code: 0 };
  const spec = SPEC_BY_NAME.get(name);
  if (spec === undefined) throw new FlsError("unknown_directive", `directive inconnue : ${name}`);
  return { text: `${helpText(spec)}\n`, code: 0 };
}
