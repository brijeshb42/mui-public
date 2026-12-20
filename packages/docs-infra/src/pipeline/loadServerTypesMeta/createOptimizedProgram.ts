import { createProgram } from '@mui/internal-typescript-api-extractor';
import type { CompilerOptions, Program } from '@mui/internal-typescript-api-extractor';
import type { PerformanceTracker } from './performanceTracking';
import { nameMark } from '../loadPrecomputedCodeHighlighter/performanceLogger';

export interface TypesMetaOptions {
  /**
   * Any additional options passed from the factory call
   */
  [key: string]: any;
}

/**
 * Creates a TypeScript program for component analysis.
 *
 * The program only contains the entrypoints and their dependencies, so components with
 * heavy dependencies (e.g. date-fns) don't slow down other components. Files are read
 * from disk on every call, so the program always reflects their current contents.
 *
 * @param projectPath - Path to the project directory
 * @param compilerOptions - TypeScript compiler options
 * @param entrypoints - Array of TypeScript files to analyze
 * @param options - Additional configuration options
 * @param tracker - Performance tracker for measurements
 * @param functionName - Name for performance markers
 * @param context - Context for performance markers
 * @returns The program, to release with `disposeProgram` once it is no longer needed
 */
export function createOptimizedProgram(
  projectPath: string,
  compilerOptions: CompilerOptions,
  entrypoints: string[],
  _options: TypesMetaOptions = {},
  tracker?: PerformanceTracker,
  functionName?: string,
  context?: string[],
): Program {
  const getProgramStart = tracker?.mark(nameMark(functionName!, 'Get Program Start', context!));
  const program = createProgram(entrypoints, {
    ...compilerOptions,
    rootDir: compilerOptions.rootDir || projectPath,
    types: compilerOptions.types || [],
    skipLibCheck: true,
  });
  const getProgramEnd = tracker?.mark(nameMark(functionName!, 'Program Retrieved', context!));
  if (tracker && getProgramStart && getProgramEnd) {
    tracker.measure(
      nameMark(functionName!, 'Program Retrieval', context!),
      getProgramStart,
      getProgramEnd,
    );
  }

  return program;
}
