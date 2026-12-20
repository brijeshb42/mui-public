import type * as ts from './ts';

/**
 * Lists the declarations of a symbol that are part of the program.
 */
export function getDeclarations(symbol: ts.Symbol | undefined): ts.Declaration[] {
  return (symbol?.declarations ?? []).flatMap((handle) => handle.resolve() ?? []);
}

/**
 * Returns the declaration a symbol's type is read at: its value declaration, or its
 * first declaration when it has no value.
 */
export function getPrimaryDeclaration(symbol: ts.Symbol | undefined): ts.Declaration | undefined {
  return symbol?.valueDeclaration?.resolve() ?? getDeclarations(symbol)[0];
}
