#!/usr/bin/env node
// Assembles a Vercel Build Output API (v3) directory after `npm run build`:
//   .vercel/output/static/                 ← apps/web/dist (the website)
//   .vercel/output/functions/api/mcp.func/ ← bundled remote MCP endpoint
//   .vercel/output/config.json             ← routes + security headers
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, '.vercel/output');
rmSync(out, { recursive: true, force: true });

// 1. Static site
mkdirSync(`${out}/static`, { recursive: true });
cpSync(resolve(root, 'apps/web/dist'), `${out}/static`, { recursive: true });

// 2. MCP function (single ESM bundle, schema inlined)
const fnDir = `${out}/functions/api/mcp.func`;
mkdirSync(fnDir, { recursive: true });
const entry = resolve(root, '.vercel/mcp-entry.mjs');
writeFileSync(
  entry,
  `import schema from '../data/schema.json' with { type: 'json' };
import { createHttpMcpHandler } from '../packages/sandbox/dist/http-mcp.js';
export default createHttpMcpHandler(schema);
`,
);
await build({
  entryPoints: [entry],
  outfile: `${fnDir}/index.mjs`,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  minify: true,
  legalComments: 'none',
  // Some dependencies are CommonJS and call require(); give the ESM bundle a require().
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: 'warning',
});
rmSync(entry);
writeFileSync(
  `${fnDir}/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: true, maxDuration: 10 }, null, 2),
);

// 3. Routing and headers
const security = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
};
const { FINDER_SCRIPT } = await import(resolve(root, 'packages/core/dist/finder.js'));
const finderHash = createHash('sha256').update(FINDER_SCRIPT).digest('base64');
const csp =
  `default-src 'self'; script-src 'self' 'sha256-${finderHash}'; ` + "style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; " +
  "font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'";

writeFileSync(
  `${out}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        // One public address: send the vercel.app address to the custom domain (the MCP endpoint keeps working on both).
        {
          src: '/((?!api/|mcp$).*)',
          has: [{ type: 'host', value: 'access-to-housing-data.vercel.app' }],
          status: 308,
          headers: { Location: 'https://housing-data.dougdevitre.org/$1' },
        },
        { src: '/(.*)', headers: security, continue: true },
        { src: '/(?!api/)(.*)', headers: { 'Content-Security-Policy': csp }, continue: true },
        { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
        { src: '/audio/(en|es|shared)/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
        { src: '/audio/manifest\\.json', headers: { 'Cache-Control': 'public, max-age=0, must-revalidate' }, continue: true },
        { src: '/schema\\.json', headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' }, continue: true },
        { handle: 'filesystem' },
        { src: '/mcp', dest: '/api/mcp' },
      ],
    },
    null,
    2,
  ),
);
console.log('Vercel build output ready: static site + /api/mcp');
