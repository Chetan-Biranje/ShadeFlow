import { describe, expect, it } from 'vitest';
import { compile, execute } from '../packages/workflow-engine';
import { workflowSchema } from '../packages/node-sdk';
import starter from '../templates/starter.json';
import { POST } from '../apps/web/app/api/v1/runs/route';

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
