import path from 'node:path';
import * as ts from '../../src/ts';
import { createProgram } from '../../src/typescriptApi';

type InMemoryFiles = Record<string, string>;

export function createInMemoryProgram(
  filePath: string,
  sourceText: string,
  options?: ts.RawCompilerOptions,
): ts.Program;
export function createInMemoryProgram(
  files: InMemoryFiles,
  options?: ts.RawCompilerOptions,
): ts.Program;
export function createInMemoryProgram(
  filePathOrFiles: string | InMemoryFiles,
  sourceTextOrOptions?: string | ts.RawCompilerOptions,
  options: ts.RawCompilerOptions = {},
): ts.Program {
  const files =
    typeof filePathOrFiles === 'string'
      ? { [filePathOrFiles]: sourceTextOrOptions as string }
      : filePathOrFiles;
  const rootNames = Object.keys(files);
  const compilerOptions: ts.RawCompilerOptions = {
    rootDir: path.dirname(rootNames[0]!),
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.Node16,
    moduleResolution: ts.ModuleResolutionKind.Node16,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    ...(typeof sourceTextOrOptions === 'string' ? options : sourceTextOrOptions),
  };

  return createProgram(rootNames, compilerOptions, new Map(Object.entries(files)));
}
