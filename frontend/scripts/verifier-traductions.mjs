/**
 * Vérifie que l’interface est entièrement traduite en arabe : `npm run i18n:check`.
 * Échoue si un gabarit contient un texte français écrit en dur, ou si un texte passé à t()
 * (ou à un composant partagé qui le traduit) n’a pas de version arabe.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HtmlParser, visitAll } from '@angular/compiler';
import ts from 'typescript';

const APP = fileURLToPath(new URL('../src/app', import.meta.url));
const BACKEND = fileURLToPath(new URL('../../backend/src', import.meta.url));

/** Entrées traduites par les composants app-* eux-mêmes ; ailleurs, l’attribut doit passer par t(). */
const ENTREES =
  /^(label|title|text|hint|description|error|unit|unite|placeholder|alt|aria-label|data-label)$/;
/** Noms propres, exemples de saisie et symboles identiques dans les deux langues. */
const INVARIANTS =
  /Zitoun Bank|nom@domaine\.tn|\bAa\b|\bpx\b|Huilerie (Ben Salah|El Amal|Chaabane)|Moulin Zaafrane|Henchir El Ain|^Med Olive Export$|^(Playfair Display|DM Sans|Noto Kufi Arabic) [\d /]+$|^Africa\/Tunis$|^Arrow\w+$/g;
const LETTRES = /\p{L}/u;

/** Charge un module de données TypeScript sans importer le reste de l’application. */
async function charger(fichier) {
  const { outputText } = ts.transpileModule(readFileSync(join(APP, fichier), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
}
const { TEXTES } = await charger('core/i18n.ts');
const { AR } = await charger('core/i18n-ar.ts');

const erreurs = new Map();
const signaler = (type, texte, ou) => {
  const cle = `${type} : ${texte}`;
  if (!erreurs.has(cle)) erreurs.set(cle, ou);
};
const exiger = (cle, ou) => {
  if (!LETTRES.test(cle.replace(INVARIANTS, ''))) return;
  if (!TEXTES[cle] && !Object.hasOwn(AR, cle)) signaler('sans traduction', cle, ou);
};

/** Textes passés à t('…'), y compris t(condition ? 'a' : 'b'). */
function appels(code, ou) {
  const source = ts.createSourceFile('x.ts', code, ts.ScriptTarget.ES2022, true);
  const litteraux = (n) => {
    if (ts.isStringLiteral(n)) exiger(n.text, ou);
    else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach(litteraux);
  };
  const visiter = (n) => {
    if (
      ts.isCallExpression(n) &&
      (ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : '') === 't'
    )
      litteraux(n.arguments[0]);
    ts.forEachChild(n, visiter);
  };
  visiter(source);
}

function gabarit(html, ou) {
  const { rootNodes, errors } = new HtmlParser().parse(html, ou, {
    tokenizeBlocks: true,
    tokenizeLet: true,
  });
  if (errors.length) throw new Error(`${ou} : ${errors[0].msg}`);
  const sous = (noeuds) => visitAll(visiteur, noeuds ?? []);
  const visiteur = {
    visitElement(e) {
      const composant = e.name.startsWith('app-') || e.name.startsWith(':svg:app-');
      for (const a of e.attrs) {
        if (/^[[(*]/.test(a.name)) {
          if (a.name.startsWith('[')) appels(`(${a.value})`, ou);
        } else if (composant && (ENTREES.test(a.name) || a.name === 'valeur')) exiger(a.value, ou);
        else if (ENTREES.test(a.name) && LETTRES.test(a.value.replace(INVARIANTS, '')))
          if (!e.attrs.some((x) => x.name === 'lang'))
            signaler('attribut en dur', `${a.name}="${a.value}"`, ou);
      }
      // Un élément avec lang="…" est volontairement écrit dans cette langue.
      if (!e.attrs.some((a) => a.name === 'lang')) sous(e.children);
    },
    visitText(t) {
      const source = t.sourceSpan.start.file.content.slice(
        t.sourceSpan.start.offset,
        t.sourceSpan.end.offset,
      );
      for (const [, code] of source.matchAll(/\{\{([\s\S]*?)\}\}/g)) appels(`(${code})`, ou);
      const fixe = source
        .replace(/\{\{[\s\S]*?\}\}/g, ' ')
        .replace(INVARIANTS, '')
        .trim();
      if (LETTRES.test(fixe)) signaler('texte en dur', fixe.replace(/\s+/g, ' '), ou);
    },
    visitBlock: (b) => sous(b.children),
    visitComponent: (c) => sous(c.children),
    visitAttribute() {},
    visitComment() {},
    visitExpansion() {},
    visitExpansionCase() {},
    visitBlockParameter() {},
    visitLetDeclaration() {},
    visitDirective() {},
  };
  sous(rootNodes);
}

/** Phrases françaises d’un fichier TypeScript ou JavaScript (messages d’erreur, notifications, listes…). */
function phrases(code, ou) {
  const visiter = (n) => {
    if (ts.isImportDeclaration(n) || ts.isDecorator(n)) return;
    if (ts.isNewExpression(n) || /^console\./.test(n.expression?.getText?.() ?? '')) return;
    if (ts.isStringLiteral(n) && /^[A-ZÀ-Ý«{].*([ ’é]|[a-z]{3})/.test(n.text)) {
      if (!n.text.includes('font-')) exiger(n.text, ou);
    }
    ts.forEachChild(n, visiter);
  };
  visiter(ts.createSourceFile('x.ts', code, ts.ScriptTarget.ES2022, true));
}

const lister = (dossier, ext) =>
  readdirSync(dossier, { recursive: true })
    .filter((f) => ext.test(f))
    .map((f) => join(dossier, f));

for (const fichier of lister(APP, /\.(ts|html)$/)) {
  const ou = relative(APP, fichier).replaceAll('\\', '/');
  if (ou.startsWith('core/i18n')) continue;
  const code = readFileSync(fichier, 'utf8');
  if (fichier.endsWith('.html')) {
    gabarit(code, ou);
    continue;
  }
  const inline = code.match(/template: (`|')([\s\S]*?)\1,\n/);
  if (inline) gabarit(inline[2], ou);
  appels(code, ou);
  phrases(code, ou);
}
// Messages d’erreur de l’API, affichés tels quels en français et traduits par l’interface.
for (const fichier of lister(join(BACKEND, 'routes'), /\.js$/).concat(
  lister(join(BACKEND, 'middleware'), /\.js$/),
)) {
  const code = readFileSync(fichier, 'utf8');
  for (const [, message] of code.matchAll(/(?:message|erreur): '([^']+)'/g))
    exiger(message, 'backend/' + relative(BACKEND, fichier).replaceAll('\\', '/'));
}

if (erreurs.size) {
  for (const [texte, ou] of erreurs) console.error(`${ou} : ${texte}`);
  console.error(`\n${erreurs.size} texte(s) à traduire (voir src/app/core/i18n-ar.ts).`);
  process.exit(1);
}
console.log('Traduction arabe complète.');
