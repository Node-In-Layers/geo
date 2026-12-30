#!/bin/bash
set -e

# Build parent geo package so we can embed it
npm --prefix .. run build

rm -Rf ./dist

# Bundle built geo into local node_modules for runtime self-containment
rm -Rf ./node_modules/@node-in-layers/geo
mkdir -p ./node_modules/@node-in-layers/geo
cp -R ../dist/* ./node_modules/@node-in-layers/geo/

# Generate minified entries.json from manifest + markdown
node ./bin/build-entries.mjs

npm run tsc -- -p ./tsconfig.json
mkdir -p ./dist/knowledge
cp ./src/knowledge/entries.json ./dist/knowledge/entries.json
node - <<'NODE'
const fs = require('fs');
const geoPkg = JSON.parse(fs.readFileSync('../package.json','utf8'));
const mcpPkg = JSON.parse(fs.readFileSync('./package.json','utf8'));
mcpPkg.version = geoPkg.version;
mcpPkg.dependencies = mcpPkg.dependencies || {};
mcpPkg.dependencies['@node-in-layers/geo'] = geoPkg.version;
fs.mkdirSync('./dist', { recursive: true });
fs.writeFileSync('./dist/package.json', JSON.stringify(mcpPkg, null, 2));
NODE
cp README.md ./dist
cp -R ./bin/ ./dist/
rm ./dist/bin/build.sh

sed -i -e 's/..\/dist\//..\//g' ./dist/bin/mcp_server.js
