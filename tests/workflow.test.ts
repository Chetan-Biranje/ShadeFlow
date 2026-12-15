import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compile, execute } from '../packages/workflow-engine';
import { workflowSchema } from '../packages/node-sdk';
import starter from '../templates/starter.json';
import { openRunHistory } from '../packages/database/run-history';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GET, POST } from '../apps/web/app/api/v1/runs/route';

const workflow = () => workflowSchema.parse(starter);
const call = (body: string, contentType = 'application/json') =>
  POST(new Request('http://localhost/api/v1/runs', { method: 'POST', body, headers: { 'Content-Type': contentType } }));

describe('execution', () => {
  it('runs the trigger and true branch and skips the false branch', () => {
    const result = execute(workflow());
    expect(result[0]).toMatchObject({ id: 'start', payload: { active: true } });
    expect(result[1]).toMatchObject({ port: 'true' });
    expect(result[2]).toMatchObject({ id: 'ready', payload: { status: 'ready' } });
    expect(result[3]).toEqual({ id: 'paused', status: 'skipped' });
  });

  it('routes a false value and maps selected fields through a merge', () => {
    const graph = workflow();
    graph.nodes[0].config.active = false;
    graph.nodes.push(
      { id: 'merge', kind: 'merge', config: {}, position: { x: 0, y: 0 } },
      { id: 'map', kind: 'transform', config: { fields: { result: 'status', missing: 'unknown' } }, position: { x: 0, y: 0 } },
    );
    graph.edges.push(
      { id: 'ready-merge', source: 'ready', target: 'merge', port: 'out' },
      { id: 'paused-merge', source: 'paused', target: 'merge', port: 'out' },
      { id: 'merge-map', source: 'merge', target: 'map', port: 'out' },
    );
    expect(execute(graph).at(-1)).toMatchObject({ id: 'map', payload: { result: 'paused' } });
    const last = execute(graph).at(-1);
    expect(last && 'payload' in last && Object.keys(last.payload)).toEqual(['result']);
  });

  it('merges active predecessors deterministically in edge order', () => {
    const graph = workflow();
    graph.nodes.push({ id: 'merge', kind: 'merge', config: {}, position: { x: 0, y: 0 } });
    graph.edges = [
      ...graph.edges.slice(0, 2),
      { id: 'start-paused', source: 'start', target: 'paused', port: 'out' },
      { id: 'ready-merge', source: 'ready', target: 'merge', port: 'out' },
      { id: 'paused-merge', source: 'paused', target: 'merge', port: 'out' },
    ];
    expect(execute(graph).at(-1)).toMatchObject({ payload: { status: 'paused' } });
  });

  it('rejects cycles, unknown targets, bad ports and invalid configuration', () => {
    const graph = workflow();
    graph.edges[0].source = 'ready';
    expect(() => compile(graph)).toThrow('cycle');
    graph.edges[0].source = 'absent';
    expect(() => compile(graph)).toThrow('missing node');
    graph.edges[0].source = 'start';
    graph.edges[0].port = 'true';
    expect(() => compile(graph)).toThrow('Invalid output port');
    graph.edges[0].port = 'out';
    graph.nodes[1].config = { equals: true };
    expect(() => compile(graph)).toThrow('Invalid configuration');
  });
});

describe('manual run API', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'shadeflow-test-'));
    vi.stubEnv('SHADEFLOW_HISTORY_PATH', join(directory, 'history.sqlite'));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(directory, { recursive: true, force: true });
  });

  it('persists a bounded history of run metadata across database connections', async () => {
    const history = openRunHistory();
    for (let index = 0; index < 100; index++) history.record(index, 0);
    history.close();

    const response = await call(JSON.stringify(workflow()));
    const { run } = await response.json();
    const listing = GET();
    expect(listing.headers.get('cache-control')).toBe('no-store');
    const { runs } = await listing.json();
    expect(runs).toHaveLength(100);
    expect(runs[0]).toEqual({ id: run.id, completedAt: run.completedAt, succeeded: 3, skipped: 1 });
    expect(runs.at(-1)).toMatchObject({ succeeded: 1, skipped: 0 });
  });

  it('preserves the execution preview if the history database is unavailable', async () => {
    vi.stubEnv('SHADEFLOW_HISTORY_PATH', directory);
    const response = await call(JSON.stringify(workflow()));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      steps: expect.any(Array),
      historyWarning: expect.any(String),
    });
    expect(GET().status).toBe(503);
  });

  it('returns execution output without caching', async () => {
    const response = await call(JSON.stringify(workflow()));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect((await response.json()).steps).toHaveLength(4);
  });

  it('rejects bad JSON, oversized inputs and incompatible media types', async () => {
    expect((await call('{')).status).toBe(400);
    expect((await call(' '.repeat(65_537))).status).toBe(413);
    expect((await call('{}', 'text/plain')).status).toBe(415);
  });
});
