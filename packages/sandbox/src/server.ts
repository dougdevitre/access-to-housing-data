#!/usr/bin/env node
/**
 * Local, read-only, OData-style API over fictional mock data.
 *   PORT (default 8787), HOST (default 127.0.0.1), SANDBOX_COUNT (default 200), SANDBOX_SEED (default 42)
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { MockStore, QueryError, loadIndex } from './store.js';

export function createSandbox(store: MockStore) {
  return createServer((req: IncomingMessage, res: ServerResponse) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(body, null, 2));
    };
    if (req.method === 'OPTIONS') return send(204, null);
    if (req.method !== 'GET') return send(405, { error: { code: '405', message: 'Read-only sandbox: only GET is supported.' } });

    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const path = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
      const p = url.searchParams;

      if (path === '/') {
        return send(200, {
          name: 'access-to-housing-data sandbox',
          note: 'All data is fictional. Not affiliated with RESO.',
          dictionaryVersion: store.index.schema.dictionaryVersion,
          resources: store.resources().map((r) => ({ name: r, url: `/${r}`, count: store.all(r)!.length })),
          examples: [
            "/Property?$top=5&$select=ListingKey,ListPrice,City",
            "/Property?$filter=PropertyType eq 'Residential' and ListPrice le 500000&$orderby=ListPrice desc",
            "/Property?$filter=contains(City,'Cedar')&$count=true",
            '/$metadata',
          ],
        });
      }
      if (path === '/$metadata') {
        return send(200, {
          resources: store.resources().map((r) => ({
            name: r,
            key: store.index.keyField(r)?.name,
            fields: store.index.fieldsFor(r).map((f) => ({ name: f.name, type: f.type, lookup: f.lookupName ?? undefined })),
          })),
        });
      }

      const single = /^\/([A-Za-z]+)\('((?:[^']|'')+)'\)$/.exec(path);
      if (single) {
        const [, resource, key] = single;
        const rec = store.byKey(resource!, key!.replace(/''/g, "'"));
        return rec ? send(200, rec) : send(404, { error: { code: '404', message: 'Not found' } });
      }

      const coll = /^\/([A-Za-z]+)$/.exec(path);
      if (coll) {
        const resource = coll[1]!;
        const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined);
        const { value, count } = store.query(resource, {
          filter: p.get('$filter') ?? undefined,
          select: p.get('$select') ?? undefined,
          orderby: p.get('$orderby') ?? undefined,
          top: num('$top'),
          skip: num('$skip'),
        });
        return send(200, {
          '@odata.context': `$metadata#${resource}`,
          ...(p.get('$count') === 'true' ? { '@odata.count': count } : {}),
          value,
        });
      }
      return send(404, { error: { code: '404', message: `No route for ${path}` } });
    } catch (e) {
      const status = e instanceof QueryError ? e.status : 500;
      return send(status, { error: { code: String(status), message: status === 500 ? 'Internal error' : (e as Error).message } });
    }
  });
}

const isMain = import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('server.js');
if (isMain) {
  const store = new MockStore(loadIndex(), {
    count: Number(process.env.SANDBOX_COUNT ?? 200),
    seed: Number(process.env.SANDBOX_SEED ?? 42),
  });
  const port = Number(process.env.PORT ?? 8787);
  const host = process.env.HOST ?? '127.0.0.1';
  createSandbox(store).listen(port, host, () => {
    console.log(`Sandbox (fictional data) on http://${host}:${port}  ·  resources: ${store.resources().join(', ')}`);
  });
}
