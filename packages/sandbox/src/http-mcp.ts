/**
 * Remote MCP endpoint (Streamable HTTP, stateless, JSON responses) for serverless hosts.
 * Each POST gets a fresh server + transport; there is no session state to leak between callers.
 * Read-only tools over the dictionary and fictional mock data. No authentication is required
 * because nothing private is exposed.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { SchemaIndex, withAffordabilityAddOn, type Schema } from '@access-to-housing-data/core';
import { MockStore } from './store.js';
import { createMcpServer } from './tools.js';

const MAX_BODY_BYTES = 2 * 1024 * 1024;

export function createHttpMcpHandler(schema: Schema) {
  const index = new SchemaIndex(withAffordabilityAddOn(schema));
  const store = new MockStore(new SchemaIndex(schema), { count: 200 });

  return async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse): Promise<void> {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Allow', 'POST, OPTIONS');
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32000, message: 'This MCP endpoint is stateless: send JSON-RPC requests with POST.' },
          id: null,
        }),
      );
      return;
    }
    const length = Number(req.headers['content-length'] ?? 0);
    if (length > MAX_BODY_BYTES) {
      res.statusCode = 413;
      res.end();
      return;
    }

    const server = createMcpServer(index, store);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null }));
      }
    }
  };
}
