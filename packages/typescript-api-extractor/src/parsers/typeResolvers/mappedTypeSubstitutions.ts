import * as ts from '../../ts';
import { getDeclarations, getValueDeclaration } from '../symbolDeclarations';
import { getTypeFromTypeNode } from '../syntaxUtils';
import { unwrapParenthesizedTypeNode } from './typeOperatorTypeNodes';

/**
 * Collects the type-parameter bindings of an instantiated mapped type from the
 * alias it was instantiated through. The type parameters of the alias are bound
 * to its type arguments. When the alias is declared as a reference to another
 * alias, as in `type Outer<V> = Inner<V>`, the parameters of that alias are bound
 * to the authored arguments, and so on down to the alias that declares the
 * mapped type. Returns an empty map when the type has no generic alias.
 */
export function getMappedTypeParameterSubstitutions(
  type: ts.Type,
  checker: ts.Checker,
): Map<ts.Symbol, ts.Type> {
  const substitutions = new Map<ts.Symbol, ts.Type>();
  let declaration = getDeclarations(type.getAliasSymbol()).find(ts.isTypeAliasDeclaration);
  let typeArguments: readonly (ts.Type | undefined)[] = type.getAliasTypeArguments();
  const seen = new Set<ts.TypeAliasDeclaration>();
  while (declaration && !seen.has(declaration)) {
    seen.add(declaration);
    for (const [index, parameter] of (declaration.typeParameters ?? []).entries()) {
      const parameterSymbol = checker.getSymbolAtLocation(parameter.name);
      const argument =
        typeArguments[index] ??
        (parameter.defaultType && getTypeFromTypeNode(parameter.defaultType, checker));
      if (parameterSymbol && argument) {
        substitutions.set(parameterSymbol, argument);
      }
    }

    const target = unwrapParenthesizedTypeNode(declaration.type);
    if (!ts.isTypeReferenceNode(target)) {
      break;
    }
    typeArguments = (target.typeArguments ?? []).map((argument) =>
      getTypeFromTypeNode(argument, checker),
    );
    declaration = getDeclarations(getTypeReferenceSymbol(target, checker)).find(
      ts.isTypeAliasDeclaration,
    );
  }
  return substitutions;
}

function getTypeReferenceSymbol(
  reference: ts.TypeReferenceNode,
  checker: ts.Checker,
): ts.Symbol | undefined {
  const symbol = checker.getSymbolAtLocation(reference.typeName);
  return symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
}

/**
 * Reads the authored key of a generated mapped property from the property it was
 * generated from. A remapped property (`as` clause) exposes only its public name,
 * so its key is the name of that property: `left` for `getLeft`. A property named
 * by a symbol has no name to read, so its key is the type of the authored
 * `[token]` expression.
 *
 * @param property - Generated mapped property whose original key is needed.
 * @param checker - Checker used to find the property's root symbol.
 * @returns The original key type, or `undefined` when the property name is the key.
 */
export function getMappedPropertyKeyType(
  property: ts.Symbol,
  checker: ts.Checker,
): ts.Type | undefined {
  const rootSymbol = checker.getRootSymbols(property).find((root) => root !== property);
  if (!rootSymbol) {
    return undefined;
  }
  if (rootSymbol.name !== property.name) {
    return checker.getStringLiteralType(rootSymbol.name);
  }
  const declaration = getValueDeclaration(rootSymbol);
  const name = declaration && ts.getNameOfDeclaration(declaration);
  return name && ts.isComputedPropertyName(name)
    ? checker.getTypeAtLocation(name.expression)
    : undefined;
}

/**
 * Resolves a type parameter through the collected substitutions, following
 * chains while guarding against self-references and cycles.
 */
export function substituteTypeParameter(
  type: ts.Type,
  substitutions: Map<ts.Symbol, ts.Type>,
  seen: Set<ts.Symbol> = new Set(),
): ts.Type {
  if (!(type.flags & ts.TypeFlags.TypeParameter)) {
    return type;
  }

  const symbol = type.getSymbol();
  const substitution = symbol ? substitutions.get(symbol) : undefined;
  if (
    !substitution ||
    substitution === type ||
    (substitution.flags & ts.TypeFlags.TypeParameter && substitution.getSymbol() === symbol)
  ) {
    return type;
  }
  if (symbol && seen.has(symbol)) {
    return type;
  }
  if (symbol) {
    seen.add(symbol);
  }

  return substituteTypeParameter(substitution, substitutions, seen);
}
