import * as ts from '../../ts';
import type { ScopedParserContext } from '../../parserContext';
import { TypeParameterNode } from '../../models';
import type { AnyType } from '../../models';
import type { ResolveTypeInContext } from '../typeResolutionTypes';
import { getDeclarations } from '../symbolDeclarations';

/**
 * Builds type parameter nodes for function-like signatures. This helper stays
 * shared because both class methods and callable types need the same signature
 * metadata, while the top-level type-class handling remains in resolver modules.
 */
export function buildSignatureTypeParameterNodes(
  signature: ts.Signature,
  context: ScopedParserContext,
  resolveTypeReference: ResolveTypeInContext,
): TypeParameterNode[] | undefined {
  const typeParams = signature.getTypeParameters();
  if (typeParams.length === 0) {
    return undefined;
  }

  return typeParams.map((tp, index) => {
    const symbol = tp.getSymbol();
    let declaration: ts.TypeParameterDeclaration | undefined;
    const signatureDeclaration = signature.declaration?.resolve() as
      ts.SignatureDeclaration | undefined;
    const signatureTypeParamNode = signatureDeclaration?.typeParameters?.[index];
    if (signatureTypeParamNode && ts.isTypeParameterDeclaration(signatureTypeParamNode)) {
      declaration = signatureTypeParamNode;
    } else if (getDeclarations(symbol).length > 0) {
      // Prefer the declaration whose parent matches the signature's own declaration,
      // since a symbol may have multiple declarations (e.g. merged interfaces).
      const candidates = getDeclarations(symbol).filter(ts.isTypeParameterDeclaration);
      declaration = candidates.find((d) => d.parent === signatureDeclaration) ?? candidates[0];
    }
    let name = symbol?.name;
    if (!name && declaration && ts.isIdentifier(declaration.name)) {
      name = declaration.name.text;
    }
    if (!name) {
      name = `T${index}`;
    }

    let constraint: AnyType | undefined;
    if (declaration?.constraint) {
      const constraintFromNode = context.checker.getTypeAtLocation(declaration.constraint);
      constraint = resolveTypeReference(constraintFromNode, declaration.constraint, context);

      // If the model couldn't faithfully represent the constraint (degraded to 'any'
      // but the source constraint isn't actually 'any'), fall back to the base constraint
      // which may expand a checker-internal indexed-access shape to a representable form.
      if (
        constraint.kind === 'intrinsic' &&
        constraint.intrinsic === 'any' &&
        (constraintFromNode.flags & ts.TypeFlags.Any) === 0
      ) {
        const baseConstraint = context.checker.getBaseConstraintOfType(tp);
        if (baseConstraint) {
          constraint = resolveTypeReference(baseConstraint, undefined, context);
        }
      }
    }

    return new TypeParameterNode(
      name,
      constraint,
      declaration?.defaultType
        ? resolveTypeReference(
            context.checker.getTypeAtLocation(declaration.defaultType),
            declaration.defaultType,
            context,
          )
        : undefined,
    );
  });
}
