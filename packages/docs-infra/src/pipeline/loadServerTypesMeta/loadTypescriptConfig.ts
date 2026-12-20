// webpack doesn't like node: imports
// eslint-disable-next-line n/prefer-node-protocol
import fs from 'fs/promises';
// eslint-disable-next-line n/prefer-node-protocol
import path from 'path';
import { API, formatDiagnostics } from 'typescript/sync';
import type { CompilerOptions } from '@mui/internal-typescript-api-extractor';

/** Compiler options of a tsconfig, with the directory its `paths` are relative to. */
export type TsConfigCompilerOptions = CompilerOptions & { pathsBasePath?: string };

// Cache for loaded TypeScript configurations
// Uses process object to persist across Turbopack module contexts
const TSCONFIG_CACHE_KEY = Symbol.for('@mui/docs-infra/tsconfig-cache');
const TSCONFIG_WATCHERS_KEY = Symbol.for('@mui/docs-infra/tsconfig-watchers');

interface ProcessWithTsConfigCache {
  [TSCONFIG_CACHE_KEY]?: Map<
    string,
    Promise<{ projectPath: string; options: TsConfigCompilerOptions; dependencies: string[] }>
  >;
  [TSCONFIG_WATCHERS_KEY]?: Set<string>;
}

function getTsConfigCache(): Map<
  string,
  Promise<{ projectPath: string; options: TsConfigCompilerOptions; dependencies: string[] }>
> {
  const processObj = process as ProcessWithTsConfigCache;
  if (!processObj[TSCONFIG_CACHE_KEY]) {
    processObj[TSCONFIG_CACHE_KEY] = new Map();
  }
  return processObj[TSCONFIG_CACHE_KEY];
}

function getTsConfigWatchers(): Set<string> {
  const processObj = process as ProcessWithTsConfigCache;
  if (!processObj[TSCONFIG_WATCHERS_KEY]) {
    processObj[TSCONFIG_WATCHERS_KEY] = new Set();
  }
  return processObj[TSCONFIG_WATCHERS_KEY];
}

function setupFileWatcher(filePath: string): void {
  const cache = getTsConfigCache();
  const watchers = getTsConfigWatchers();

  // Skip if already watching this file
  if (watchers.has(filePath)) {
    return;
  }

  // Mark as watching
  watchers.add(filePath);

  // Set up file watcher
  const watcher = fs.watch(filePath);

  // Handle file changes
  (async () => {
    try {
      for await (const event of watcher) {
        if (event.eventType === 'change') {
          // Any cached config may extend the changed file, purge them all
          cache.clear();
        }
      }
    } catch {
      // Watcher was closed or file was deleted
      watchers.delete(filePath);
    }
  })();
}

/**
 * Reads and parses a tsconfig, letting TypeScript resolve `extends` with the same
 * semantics as `tsc`. Throws the first configuration error as an `Error`.
 */
async function loadTypescriptConfigUncached(configPath: string) {
  const projectPath = path.dirname(configPath);

  // Fails with the file system's own error when the tsconfig is missing
  await fs.access(configPath);

  const api = new API();
  try {
    // Parsing the config file doesn't report syntax errors of the JSON itself
    const syntaxError = api.readConfigFile(configPath).error;
    const parsed = api.parseConfigFile(configPath);
    const [diagnostic] = syntaxError ? [syntaxError] : parsed.errors;
    if (diagnostic) {
      throw new Error(formatDiagnostics([diagnostic], api).trim());
    }

    // The files a tsconfig extends are only listed for a project that is open
    const snapshot = api.createSnapshot({ openProjects: [configPath] });
    const configFiles = snapshot.getConfiguredProject(configPath)?.program.getConfigFileNames();
    if (!configFiles) {
      throw new Error(`Could not open the TypeScript project of ${configPath}`);
    }
    // TypeScript reports extended files with forward slashes
    const extendedFiles = configFiles
      .map((file) => path.normalize(file))
      .filter((file) => file !== configPath);
    extendedFiles.forEach(setupFileWatcher);

    return {
      projectPath,
      options: parsed.options as TsConfigCompilerOptions,
      dependencies: [configPath, ...extendedFiles],
    };
  } finally {
    api.close();
  }
}

/**
 * Loads a tsconfig and caches the result until the tsconfig or any file it extends changes.
 * Failed loads are not cached, so a fixed tsconfig is picked up on the next call.
 */
export async function loadTypescriptConfig(configPath: string) {
  const cache = getTsConfigCache();

  // Return cached promise if it exists
  const cached = cache.get(configPath);
  if (cached) {
    return cached;
  }

  // Set up file watcher to purge cache on changes
  setupFileWatcher(configPath);

  // Create and cache the promise
  const promise = loadTypescriptConfigUncached(configPath);
  cache.set(configPath, promise);

  try {
    return await promise;
  } catch (error) {
    // Leave a newer load alone if the cache was purged while this one ran
    if (cache.get(configPath) === promise) {
      cache.delete(configPath);
    }
    throw error;
  }
}
