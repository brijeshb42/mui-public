import path from 'node:path';
import { formatDiagnostics } from 'typescript/sync';
import { getApi } from './typescriptApi';

/**
 * Loads and parses a `tsconfig` file and returns its compiler options and file names.
 * @param tsConfigPath The location for a `tsconfig.json` file
 */
export function loadConfig(tsConfigPath: string) {
  const api = getApi();
  const { options, errors, fileNames } = api.parseConfigFile(path.resolve(tsConfigPath));

  if (errors.length > 0) {
    throw new Error(formatDiagnostics([errors[0]], api));
  }

  return { options, fileNames };
}
