import { API } from 'typescript/sync';
import type { Program, RawCompilerOptions, Snapshot } from 'typescript/sync';
import { createFileSystemLayer } from 'typescript/fs';

let sharedApi: API | undefined;

/**
 * Returns the TypeScript compiler process that every program of this package
 * lives in. It starts on first use and ends with the Node.js process.
 */
export function getApi(): API {
  sharedApi ??= new API();
  return sharedApi;
}

interface ProgramOrigin {
  // Disposing the snapshot disposes its program, so it stays referenced as long as the program.
  snapshot: Snapshot;
  sourceTexts: ReadonlyMap<string, string> | undefined;
}

const programOrigins = new WeakMap<Program, ProgramOrigin>();

/**
 * Creates a TypeScript program.
 *
 * @param rootNames - Absolute paths of the files the program starts from.
 * @param options - Compiler options returned by `loadConfig` or supplied directly.
 * @param sourceTexts - Contents by absolute file path that take the place of the
 * files on disk, for files that only exist in memory.
 * @returns The program, which holds compiler resources until it is disposed.
 */
export function createProgram(
  rootNames: readonly string[],
  options: RawCompilerOptions,
  sourceTexts?: ReadonlyMap<string, string>,
): Program {
  const snapshot = getApi().createSnapshot({
    createPrograms: [{ rootFiles: rootNames, compilerOptions: options }],
    fileSystem: sourceTexts ? createFileSystemLayer([...sourceTexts]) : undefined,
  });
  const [program] = snapshot.operation.createdPrograms;
  programOrigins.set(program, { snapshot, sourceTexts });
  return program;
}

/**
 * Creates a copy of a program in which some files have other contents.
 *
 * @param program - Program created by `createProgram`.
 * @param options - Compiler options of the copy.
 * @param replacedTexts - New contents by absolute file path.
 * @returns The copy and a function that releases its compiler resources.
 */
export function createProgramWithReplacedFiles(
  program: Program,
  options: RawCompilerOptions,
  replacedTexts: ReadonlyMap<string, string>,
): { program: Program; dispose: () => void } {
  const copy = createProgram(
    program.getRootFileNames(),
    options,
    new Map([...(programOrigins.get(program)?.sourceTexts ?? []), ...replacedTexts]),
  );
  return { program: copy, dispose: () => programOrigins.get(copy)?.snapshot.dispose() };
}
