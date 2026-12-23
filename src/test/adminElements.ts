/**
 * Reads, without running them, the screens of the current admin: every button, field or filter,
 * tab and table column, with the name a person sees. Used by the functions inventory test.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import ts from "typescript";

export interface AdminElement {
  file: string;
  line: number;
  /** « bouton : Enregistrer »: what is compared with the frozen list. */
  signature: string;
}

const parse = (file: string) => ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

function resolveImport(from: string, specifier: string): string | null {
  const base = specifier.startsWith("@/") ? join("src", specifier.slice(2)) : specifier.startsWith(".") ? normalize(join(dirname(from), specifier)) : null;
  if (!base) return null;
  return [base, `${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`].find((file) => existsSync(file) && statSync(file).isFile()) ?? null;
}

/** Component files reached from the admin page. Shared base components and the new admin are left out. */
export function adminScreenFiles(entry = "src/pages/Admin.tsx"): string[] {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const walk = (node: ts.Node) => {
      const specifier = ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
        ? node.moduleSpecifier
        : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword ? node.arguments[0] : undefined;
      const target = specifier && ts.isStringLiteral(specifier) ? resolveImport(file, specifier.text) : null;
      if (target?.endsWith(".tsx") && !/^src\/components\/(ui|adminV2)\//.test(target)) visit(target);
      ts.forEachChild(node, walk);
    };
    walk(parse(file));
  };
  visit(entry);
  return [...seen].sort();
}

const COLUMNS = new Set(["th", "TableHead"]);
const TABS = new Set(["TabsTrigger", "ToggleGroupItem"]);
const BUTTONS = new Set(["button", "Button", "SaveButton", "AlertDialogAction", "DropdownMenuItem", "a", "Link"]);
const CHANGES = ["onChange", "onValueChange", "onCheckedChange", "onPressedChange", "onOpenChange"];
const NAMES = ["aria-label", "label", "title", "placeholder"];

const clean = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 90);

function kindOf(tag: string, attributes: Set<string>): string | null {
  if (COLUMNS.has(tag)) return "colonne";
  if (TABS.has(tag)) return "onglet";
  if (BUTTONS.has(tag) || attributes.has("onClick")) return "bouton";
  return CHANGES.some((name) => name !== "onOpenChange" && attributes.has(name)) ? "champ" : null;
}

/** Written words inside an element, else the expression it shows. */
function shownText(node: ts.JsxElement): string {
  const words: string[] = [];
  const shown: string[] = [];
  const walk = (child: ts.Node, inAttribute: boolean) => {
    if (ts.isJsxText(child)) words.push(child.text);
    else if (ts.isStringLiteral(child) && !inAttribute) words.push(child.text);
    else if (ts.isJsxExpression(child) && child.expression && !inAttribute) shown.push(child.expression.getText());
    if (!ts.isJsxAttributes(child)) ts.forEachChild(child, (next) => walk(next, inAttribute));
  };
  node.children.forEach((child) => walk(child, false));
  return clean(words.join(" ")) || clean(shown.join(" "));
}

/** Names in the list an element is repeated over (`COLUMNS.map((name) => <th>{name}</th>)`), when written in the same file. */
function repeatedNames(node: ts.Node, source: ts.SourceFile): string[] {
  let current: ts.Node = node;
  while (current.parent && !ts.isJsxElement(current.parent) && !ts.isJsxFragment(current.parent)) {
    current = current.parent;
    if (!ts.isCallExpression(current) || !ts.isPropertyAccessExpression(current.expression) || current.expression.name.text !== "map") continue;
    let list: ts.Node = current.expression.expression;
    while (ts.isParenthesizedExpression(list) || ts.isAsExpression(list)) list = list.expression;
    if (ts.isIdentifier(list)) {
      const wanted = list.text;
      const find = (child: ts.Node): ts.Node | undefined =>
        ts.isVariableDeclaration(child) && child.name.getText() === wanted ? child.initializer : ts.forEachChild(child, find);
      list = find(source) ?? list;
      while (ts.isParenthesizedExpression(list) || ts.isAsExpression(list)) list = list.expression;
    }
    if (!ts.isArrayLiteralExpression(list)) return [];
    return list.elements.map((item) => {
      if (ts.isStringLiteralLike(item)) return clean(item.text);
      if (ts.isArrayLiteralExpression(item)) return clean(item.elements.filter(ts.isStringLiteralLike).map((part) => part.text).join(" / ") || item.getText());
      if (!ts.isObjectLiteralExpression(item)) return clean(item.getText());
      const named = item.properties.find((property): property is ts.PropertyAssignment =>
        ts.isPropertyAssignment(property) && ["label", "title", "name", "header", "text"].includes(property.name.getText()) && ts.isStringLiteralLike(property.initializer));
      return clean(named ? (named.initializer as ts.StringLiteralLike).text : item.getText());
    });
  }
  return [];
}

export function adminElements(file: string): AdminElement[] {
  const source = parse(file);
  const found: AdminElement[] = [];
  const walk = (node: ts.Node) => {
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
    if (opening) {
      const attributes = new Map(opening.attributes.properties.filter(ts.isJsxAttribute).map((attribute) => [attribute.name.getText(), attribute.initializer]));
      const kind = kindOf(opening.tagName.getText(), new Set(attributes.keys()));
      if (kind) {
        const read = (name: string) => {
          const value = attributes.get(name);
          if (!value) return "";
          return clean(ts.isStringLiteral(value) ? value.text : value.getText().replace(/^\{|\}$/g, ""));
        };
        const written = ts.isJsxElement(node) ? shownText(node) : "";
        // The text inside a list is its options: its value says better which field it is.
        const own = (kind === "champ" ? ["checked", "value"] : []).map(read).find(Boolean);
        const name = NAMES.map(read).find(Boolean) || own || written || ["value", "id", "onClick"].map(read).find(Boolean) || "sans nom";
        const repeated = repeatedNames(node, source);
        const line = source.getLineAndCharacterOfPosition(opening.getStart()).line + 1;
        for (const label of repeated.length ? repeated.map((item) => `${name} · ${item}`) : [name]) found.push({ file, line, signature: `${kind} : ${label}` });
      }
    }
    ts.forEachChild(node, walk);
  };
  walk(source);
  return found;
}
