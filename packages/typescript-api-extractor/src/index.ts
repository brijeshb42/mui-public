export * from './config';
export * from './parser';
export * from './models';

export { createProgram, disposeProgram } from './typescriptApi';
export type { RawCompilerOptions as CompilerOptions, Program } from 'typescript/sync';
