import {
  createProgram,
  disposeProgram,
  parseFromProgram,
} from '@mui/internal-typescript-api-extractor';
import type * as tae from '@mui/internal-typescript-api-extractor';
import * as ts from './ts';
import { PARSER_OPTIONS } from './constants';

const ROOT = '/virtual';
const LIB_PATH = `${ROOT}/lib.d.ts`;

let defaultLibPath: string | undefined;

export interface ParseTestSourcesOptions {
  /**
   * Declarations that take the place of the default library. Types declared here are external
   * to the parsed sources, which is what makes the parser preserve constructs such as
   * `keyof` rather than expanding them away — a locally declared operand is expanded.
   * Omit to parse without a standard library at all.
   */
  lib?: string;
  /**
   * Places `lib` where TypeScript installs its libraries, under `node_modules`, so the parser
   * treats its types as external with a declaration source, as it does a real build's lib types.
   */
  installedLib?: boolean;
  /** Overrides merged over the pipeline's own extraction policy. */
  parserOptions?: tae.ParserOptions;
}

/**
 * Parses TypeScript sources the way the pipeline does, without touching the filesystem.
 *
 * Tests that assert on parsed exports should start from source rather than hand-built
 * nodes, so they stay honest about what `typescript-api-extractor` actually emits. The
 * extraction policy is the pipeline's own, so a shape the real build declines to resolve
 * is left unresolved here too.
 *
 * Sources are keyed by file name (e.g. `ComponentRootDataAttributes.ts`) and may import
 * each other by relative path. The first entry is the entrypoint.
 */
export function parseTestSources(
  sources: Record<string, string>,
  options: ParseTestSourcesOptions = {},
): tae.ExportNode[] {
  const { program, entrypoint } = createTestProgram(sources, options.lib, options.installedLib);

  return parseFromProgram(entrypoint, program, {
    ...PARSER_OPTIONS,
    ...options.parserOptions,
  }).exports;
}

/**
 * Finds the compiler's own `lib.es5.d.ts`. Virtual library declarations take its place,
 * so the compiler and the parser treat them as the default library.
 */
export function getDefaultLibPath(): string {
  if (!defaultLibPath) {
    const probePath = `${ROOT}/probe.ts`;
    const program = createProgram([probePath], { lib: ['es5'] }, new Map([[probePath, '']]));
    defaultLibPath = program
      .getSourceFileNames()
      .find((fileName) => fileName.endsWith('/lib.es5.d.ts'));
    disposeProgram(program);
    if (!defaultLibPath) {
      throw new Error('Could not find lib.es5.d.ts among the files of a program.');
    }
  }
  return defaultLibPath;
}

/**
 * Builds a TypeScript program over in-memory sources, for tests that need the checker
 * itself rather than parsed exports. Sources are keyed and resolved as in
 * `parseTestSources`, and `entrypoint` is the path of the first one.
 */
export function createTestProgram(
  sources: Record<string, string>,
  lib?: string,
  installedLib = false,
): { program: ts.Program; entrypoint: string } {
  const sourceTexts = new Map<string, string>();
  const entryPaths: string[] = [];
  if (lib !== undefined && installedLib) {
    sourceTexts.set(getDefaultLibPath(), lib);
  } else if (lib !== undefined) {
    sourceTexts.set(LIB_PATH, lib);
  }

  for (const [name, text] of Object.entries(sources)) {
    const filePath = `${ROOT}/${name}`;
    sourceTexts.set(filePath, text);
    entryPaths.push(filePath);
  }

  const program = createProgram(
    lib !== undefined && !installedLib ? [...entryPaths, LIB_PATH] : entryPaths,
    {
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      strict: true,
      rootDir: ROOT,
      ...(lib !== undefined && installedLib ? { lib: ['es5'] } : { noLib: true }),
    },
    sourceTexts,
  );

  return { program, entrypoint: entryPaths[0] };
}
