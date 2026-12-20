import * as ts from '../ts';
import {
  ArrayNode,
  FunctionNode,
  IntrinsicNode,
  IntersectionNode,
  ObjectNode,
  TupleNode,
  UnionNode,
} from '../models';
import type { AnyType } from '../models';
import { TypeName } from '../models/typeName';
import { isSemanticallyReadonlyArray, isSemanticallyReadonlyTuple } from './typeContainerUtils';

/**
 * Returns true only when every bit of `flag` is set on the type. Use for flags
 * that must match exactly, as opposed to `includesCompositeFlag`.
 *
 * @param type - Checker type whose flags should be tested.
 * @param flag - Single or composite flag mask that must be fully present.
 * @returns Whether every requested bit is present.
 */
export function hasExactFlag(type: ts.Type, flag: number) {
  return (type.flags & flag) === flag;
}

/**
 * Returns true when the type has any bit of `flag` set. Use for composite flag
 * groups such as `Literal` or `EnumLike`, where matching any member is enough.
 *
 * @param type - Checker type whose flags should be tested.
 * @param flag - Flag group for which any matching bit is sufficient.
 * @returns Whether at least one requested bit is present.
 */
export function includesCompositeFlag(type: ts.Type, flag: number) {
  return (type.flags & flag) !== 0;
}

/**
 * Compares checker types by mutual assignability. Most resolution matching can
 * use TypeScript's normal assignability semantics, while collapsed conditional
 * branches need `any` to match only another `any`.
 *
 * @param type1 - First semantic type to compare.
 * @param type2 - Second semantic type to compare.
 * @param checker - Checker used for mutual assignability tests.
 * @param anyPolicy - Whether unaliased `any` follows assignability or exact matching.
 * @returns Whether the two types are equivalent under the selected policy.
 */
export function areSemanticTypesEquivalent(
  type1: ts.Type,
  type2: ts.Type,
  checker: ts.Checker,
  anyPolicy: 'assignable' | 'exact' = 'assignable',
): boolean {
  if (anyPolicy === 'exact' && (type1.flags & ts.TypeFlags.Any || type2.flags & ts.TypeFlags.Any)) {
    return Boolean(type1.flags & ts.TypeFlags.Any) && Boolean(type2.flags & ts.TypeFlags.Any);
  }

  return checker.isTypeAssignableTo(type1, type2) && checker.isTypeAssignableTo(type2, type1);
}

/**
 * Reads TypeScript's stable per-program identity for a checker type. Cache keys
 * and recursion detection require an identity that survives wrapper objects.
 *
 * @param type - Checker type whose identity should be read.
 * @returns The numeric ID TypeScript assigned to the type.
 */
export function getTypeId(type: ts.Type): number | undefined {
  return type.id;
}

/**
 * Lists the members of `keyof` applied to an operand. The checker can only apply
 * `keyof` to authored syntax, so the keys of an operand that has no syntax, such as
 * a substituted type parameter, are read from its properties and index signatures.
 *
 * @param checker - Checker that owns the operand type.
 * @param operandType - Semantic operand to which `keyof` should be applied.
 * @returns The key types, or `undefined` for an operand whose keys can't be listed:
 * a generic or non-object type, or one with a property named by a symbol.
 */
export function getKeyofMemberTypesForOperand(
  checker: ts.Checker,
  operandType: ts.Type,
): readonly ts.Type[] | undefined {
  if (
    !(operandType.flags & ts.TypeFlags.Object) ||
    checker.isArrayType(operandType) ||
    checker.isTupleType(operandType)
  ) {
    return undefined;
  }

  const members: ts.Type[] = [];
  for (const property of checker.getPropertiesOfType(operandType)) {
    if (property.name.startsWith('__@')) {
      return undefined;
    }
    members.push(
      String(Number(property.name)) === property.name
        ? checker.getNumberLiteralType(Number(property.name))
        : checker.getStringLiteralType(property.name),
    );
  }
  for (const indexInfo of checker.getIndexInfosOfType(operandType)) {
    members.push(indexInfo.keyType);
    if (indexInfo.keyType.flags & ts.TypeFlags.String) {
      members.push(checker.getNumberType());
    }
  }
  return members.length > 0 ? members : [checker.getNeverType()];
}

/**
 * Creates a shallow type node for cycle detection. The result keeps the outer
 * type identity but does not resolve nested members, preventing recursive
 * object/array/function types from expanding forever.
 *
 * @param type - Recursive semantic type whose outer shape should be preserved.
 * @param typeName - Public name already derived for the type.
 * @param checker - Checker used to distinguish array and tuple shapes.
 * @returns A model node with the same outer kind and no recursively resolved members.
 */
export function createShallowType(
  type: ts.Type,
  typeName: TypeName | undefined,
  checker: ts.Checker,
): AnyType {
  if (type.isUnionType()) {
    return new UnionNode(typeName, []);
  }

  if (type.isIntersectionType()) {
    return new IntersectionNode(typeName, [], []);
  }

  if (checker.isArrayType(type)) {
    const aliasName = type.getAliasSymbol()?.name;
    return new ArrayNode(
      aliasName
        ? new TypeName(aliasName, typeName?.namespaces, typeName?.typeArguments)
        : undefined,
      new IntrinsicNode('any'),
      isSemanticallyReadonlyArray(type) ? true : undefined,
    );
  }

  if (checker.isTupleType(type)) {
    return new TupleNode(typeName, [], isSemanticallyReadonlyTuple(type) ? true : undefined);
  }

  if (type.getCallSignatures().length >= 1) {
    return new FunctionNode(typeName, []);
  }

  return new ObjectNode(typeName, [], undefined, undefined, type.getProperties().length > 0);
}
