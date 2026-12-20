// typescript-eslint parses with the TypeScript 6 API and throws on load when `typescript`
// resolves to 7.x. A peer always resolves to the workspace's `typescript`, so swap it for a
// dependency on the TypeScript 6 API package. Remove once typescript-eslint supports
// TypeScript 7 as `typescript`: https://github.com/typescript-eslint/typescript-eslint/issues/10940
const TYPESCRIPT_6_API = 'npm:@typescript/typescript6@6.0.2';
const NEEDS_TYPESCRIPT_6_API = /^(@typescript-eslint\/.+|typescript-eslint|ts-api-utils)$/;

function readPackage(pkg) {
  if (NEEDS_TYPESCRIPT_6_API.test(pkg.name) && pkg.peerDependencies?.typescript) {
    delete pkg.peerDependencies.typescript;
    pkg.dependencies = { ...pkg.dependencies, typescript: TYPESCRIPT_6_API };
  }
  return pkg;
}

module.exports = { hooks: { readPackage } };
