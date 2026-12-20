import * as ts from '../ts';

/**
 * Checks whether a property or method is declared optional with `?`.
 *
 * @param member - Authored member to inspect.
 * @returns Whether the member carries a question token.
 */
export function isOptionalMember(member: { readonly postfixToken?: ts.Node }): boolean {
  return member.postfixToken?.kind === ts.SyntaxKind.QuestionToken;
}

/**
 * Returns the name a heritage clause element refers to: the expression of a
 * class `extends`, or the type name of an interface `extends`.
 *
 * @param element - Element of an `extends` or `implements` clause.
 * @returns The node naming the base type.
 */
export function getHeritageElementName(element: ts.HeritageClauseElement): ts.Node {
  return ts.isTypeReferenceNode(element) ? element.typeName : element.expression;
}

/**
 * Reads the type of a type node. Literal nodes that substitute a mapped key are created
 * here, so the compiler has never seen them and can't be asked about them.
 *
 * @param typeNode - Authored or substituted type node.
 * @param checker - Checker that owns the authored nodes.
 * @returns The type the node stands for.
 */
export function getTypeFromTypeNode(typeNode: ts.TypeNode, checker: ts.Checker): ts.Type {
  if (typeNode.pos < 0 && ts.isLiteralTypeNode(typeNode)) {
    if (ts.isStringLiteral(typeNode.literal)) {
      return checker.getStringLiteralType(typeNode.literal.text);
    }
    if (ts.isNumericLiteral(typeNode.literal)) {
      return checker.getNumberLiteralType(Number(typeNode.literal.text));
    }
  }
  return checker.getTypeFromTypeNode(typeNode);
}
