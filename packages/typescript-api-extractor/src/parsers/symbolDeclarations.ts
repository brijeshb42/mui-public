import type * as ts from '../ts';

/**
 * Returns a symbol's declarations as AST nodes. The checker hands out node
 * handles; a handle whose file is not part of the program resolves to nothing
 * and is left out.
 *
 * @param symbol - Symbol to read, or `undefined` for a failed lookup.
 * @returns The declaration nodes, empty when there is no symbol.
 */
export function getDeclarations(symbol: ts.Symbol | undefined): ts.Declaration[] {
  if (!symbol) {
    return [];
  }

  const declarations: ts.Declaration[] = [];
  for (const handle of symbol.declarations) {
    const declaration = handle.resolve();
    if (declaration) {
      declarations.push(declaration);
    }
  }
  return declarations;
}

/**
 * Returns a symbol's value declaration as an AST node.
 *
 * @param symbol - Symbol to read, or `undefined` for a failed lookup.
 * @returns The value declaration node, when the symbol has one.
 */
export function getValueDeclaration(symbol: ts.Symbol | undefined): ts.Declaration | undefined {
  return symbol?.valueDeclaration?.resolve();
}
