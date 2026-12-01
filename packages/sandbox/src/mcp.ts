#!/usr/bin/env node
/**
 * MCP server (stdio) exposing the dictionary, validator, mock data and Fair Housing checker
 * to AI assistants. Read-only; all data is fictional.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SchemaIndex, withAffordabilityAddOn } from '@access-to-housing-data/core';
import { MockStore, loadIndex } from './store.js';
import { createMcpServer } from './tools.js';

const index = loadIndex();
const store = new MockStore(index, { count: Number(process.env.SANDBOX_COUNT ?? 200) });
await createMcpServer(new SchemaIndex(withAffordabilityAddOn(index.schema)), store).connect(new StdioServerTransport());
