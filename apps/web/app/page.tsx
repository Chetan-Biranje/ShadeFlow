'use client';

import type { RunSummary } from '../../../packages/database/run-history';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  ReactFlow, ReactFlowProvider, Background, Controls, MiniMap, Handle, Position,
  useReactFlow, type Node, type NodeProps, type Edge, type NodeChange,
} from '@xyflow/react';
import { catalog, kinds, workflowSchema, type Kind, type Workflow } from '../../../packages/node-sdk';
import { compile, type execute } from '../../../packages/workflow-engine';
import starter from '../../../templates/starter.json';

type FlowNode = Node<{ kind: Kind }, 'step'>;
const initial = workflowSchema.parse(starter);
const storageKey = 'shadeflow.workflow.v1';

function Step({ data, selected }: NodeProps<FlowNode>) {
  return <div className={selected ? 'step selected' : 'step'}>
    {data.kind !== 'manual' && <Handle type="target" position={Position.Left} />}
    <span className="step-kind">{data.kind === 'manual' ? 'Trigger' : 'Logic'}</span>
    <strong>{catalog[data.kind].label}</strong>
    {data.kind === 'condition' ? <>
      <Handle type="source" position={Position.Right} id="true" style={{ top: '35%' }} />
      <Handle type="source" position={Position.Right} id="false" style={{ top: '70%' }} />
    </> : <Handle type="source" position={Position.Right} id="out" />}
  </div>;
}
const nodeTypes = { step: Step };

function Editor() {
  const [graph, setGraph] = useState(initial);
  const [past, setPast] = useState<Workflow[]>([]);
  const [future, setFuture] = useState<Workflow[]>([]);
  const [selected, setSelected] = useState<string>();
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');
  const [steps, setSteps] = useState<ReturnType<typeof execute>>([]);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [history, setHistory] = useState<RunSummary[]>([]);
  const [historyMessage, setHistoryMessage] = useState('Loading run history…');
  const [running, setRunning] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [copied, setCopied] = useState<Workflow['nodes'][number]>();
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [measurements, setMeasurements] = useState<Record<string, { width: number; height: number }>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const { screenToFlowPosition } = useReactFlow();
  const current = graph.nodes.find(node => node.id === selected);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setGraph(workflowSchema.parse(JSON.parse(saved)));
    } catch {
      setStatus('Could not load the saved draft.');
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(graph));
    } catch {
      setStatus('Browser storage is unavailable. Export JSON to keep your work.');
    }
  }, [graph, hydrated]);

  useEffect(() => {
    const controller = new AbortController();
    async function refreshHistory() {
      try {
        const response = await fetch('/api/v1/runs', { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('History request failed.');
        const { runs } = await response.json();
        if (!controller.signal.aborted) {
          setHistory(runs);
          setHistoryMessage(runs.length ? '' : 'No saved runs yet.');
        }
      } catch {
        if (!controller.signal.aborted) setHistoryMessage('Run history is unavailable.');
      }
    }
    void refreshHistory();
    return () => controller.abort();
  }, [historyVersion]);

  function select(id?: string, workflow = graph) {
    setSelected(id);
    setDraft(JSON.stringify(workflow.nodes.find(node => node.id === id)?.config ?? {}, null, 2));
  }

  function commit(next: Workflow) {
    setPast(history => [...history.slice(-49), graph]);
    setFuture([]);
    setGraph(next);
    setSteps([]);
  }

  function restore(direction: 'undo' | 'redo') {
    const stack = direction === 'undo' ? past : future;
    const next = stack.at(-1);
    if (!next) return;
    if (direction === 'undo') {
      setPast(stack.slice(0, -1));
      setFuture([...future, graph]);
    } else {
      setFuture(stack.slice(0, -1));
      setPast([...past, graph]);
    }
    setGraph(next);
    select(selected, next);
    setSteps([]);
  }

  function add(kind: Kind, position = { x: 60 + graph.nodes.length * 20, y: 330 }, config = catalog[kind].config) {
    if (kind === 'manual' && graph.nodes.some(node => node.kind === 'manual')) return setStatus('This workflow already has a Manual Trigger.');
    if (graph.nodes.length >= 50) return setStatus('A workflow can contain up to 50 nodes.');
    const node = { id: kind + '-' + crypto.randomUUID(), kind, position, config } as Workflow['nodes'][number];
    const next = { ...graph, nodes: [...graph.nodes, node] };
    commit(next);
    select(node.id, next);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    const kind = event.dataTransfer.getData('application/shadeflow-node') as Kind;
    if (kinds.includes(kind)) add(kind, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  }

  function move(changes: NodeChange<FlowNode>[]) {
    const measured = changes.flatMap(change =>
      change.type === 'dimensions' && change.dimensions ? [[change.id, change.dimensions] as const] : []);
    if (measured.length) setMeasurements(previous => ({ ...previous, ...Object.fromEntries(measured) }));
    if (!changes.some(change => change.type === 'position')) return;
    setPositions(previous => {
      const next = { ...previous };
      for (const change of changes) {
        if (change.type === 'position' && change.dragging && change.position) next[change.id] = change.position;
      }
      return next;
    });
  }

  function remove() {
    if (!current || graph.nodes.length === 1) return;
    commit({ ...graph, nodes: graph.nodes.filter(node => node.id !== current.id),
      edges: graph.edges.filter(edge => edge.source !== current.id && edge.target !== current.id) });
    select();
  }

  function applyConfig() {
    if (!current) return;
    try {
      const next = workflowSchema.parse({ ...graph, nodes: graph.nodes.map(node =>
        node.id === current.id ? { ...node, config: JSON.parse(draft) } : node) });
      commit(next);
      setStatus('Configuration applied.');
    } catch {
      setStatus('Enter a valid JSON object.');
    }
  }

  async function run() {
    setSteps([]);
    try {
      compile(graph);
      const body = JSON.stringify(graph);
      if (new TextEncoder().encode(body).length > 65_536) throw new Error('Workflow exceeds 64 KiB.');
      setRunning(true);
      setStatus('Running workflow…');
      const response = await fetch('/api/v1/runs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSteps(result.steps);
      setStatus(result.historyWarning ?? 'Run complete.');
      setHistoryVersion(version => version + 1);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Run failed.');
    } finally {
      setRunning(false);
    }
  }

  function exportGraph() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(graph)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'shadeflow-workflow.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const nodes: FlowNode[] = graph.nodes.map(node => ({
    id: node.id, type: 'step', position: positions[node.id] ?? node.position, data: { kind: node.kind },
    selected: node.id === selected, measured: measurements[node.id],
  }));
  const edges: Edge[] = graph.edges.map(edge => ({
    id: edge.id, source: edge.source, target: edge.target, sourceHandle: edge.port,
    label: edge.port === 'out' ? undefined : edge.port,
    style: { stroke: edge.port === 'false' ? '#e5a27e' : '#73e1bd', strokeWidth: 2 },
  }));

  return <>
    <header><div className="brand"><span className="mark">↯</span> ShadeFlow</div><span className="tagline">Connect. Automate. Build.</span></header>
    <section className="toolbar" aria-label="Workflow actions">
      <h1>Workflow editor</h1>
      <button disabled={!past.length || running} onClick={() => restore('undo')}>Undo</button>
      <button disabled={!future.length || running} onClick={() => restore('redo')}>Redo</button>
      <button disabled={running} onClick={() => fileInput.current?.click()}>Import</button>
      <button onClick={exportGraph}>Export</button>
      <button disabled={running} onClick={() => {
        try { compile(graph); setStatus('Workflow is valid.'); }
        catch (error) { setStatus(error instanceof Error ? error.message : 'Invalid workflow.'); }
      }}>Validate</button>
      <button className="primary" disabled={running || !hydrated} onClick={run}>▶ Run workflow</button>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={async event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        try {
          if (file.size > 65_536) throw new Error('File is too large.');
          const next = workflowSchema.parse(JSON.parse(await file.text()));
          commit(next);
          select();
          setStatus('Workflow imported.');
        } catch {
          setStatus('Choose a ShadeFlow v1 JSON file under 64 KiB.');
        }
      }} />
    </section>
    <main className={running ? 'workspace running' : 'workspace'} inert={running}>
      <aside className="palette"><h2>Nodes</h2>
        {kinds.map(kind => <button key={kind} draggable onDragStart={event =>
          event.dataTransfer.setData('application/shadeflow-node', kind)} onClick={() => add(kind)}>
          <strong>{catalog[kind].label}</strong><small>{catalog[kind].description}</small>
        </button>)}
        <button onClick={() => { commit(initial); select(); setStatus('Starter template loaded.'); }}>Load starter template</button>
      </aside>
      <section className="canvas" aria-label="Workflow canvas" onDrop={drop} onDragOver={event => event.preventDefault()}>
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView minZoom={0.2}
          onNodesChange={move}
          onNodeDragStop={(_, __, moved) => {
            const final = new Map(moved.map(node => [node.id, node.position]));
            commit({ ...graph, nodes: graph.nodes.map(node => ({ ...node, position: final.get(node.id) ?? node.position })) });
            setPositions({});
          }}
          onNodeClick={(_, node) => select(node.id)} onPaneClick={() => select()}
          deleteKeyCode={null}
          onEdgeDoubleClick={(_, edge) => commit({ ...graph, edges: graph.edges.filter(item => item.id !== edge.id) })}
          onConnect={connection => {
            const port = connection.sourceHandle as Workflow['edges'][number]['port'];
            if (graph.edges.length >= 150) return setStatus('A workflow can contain up to 150 connections.');
            if (graph.edges.some(edge => edge.source === connection.source && edge.target === connection.target && edge.port === port)) return;
            commit({ ...graph, edges: [...graph.edges, { id: crypto.randomUUID(), source: connection.source, target: connection.target, port }] });
          }}
          colorMode="dark">
          <Background gap={24} color="#344050" />
          <Controls />
          <MiniMap pannable zoomable nodeColor="#407a70" />
        </ReactFlow>
      </section>
      <aside className="inspector"><h2>{current ? catalog[current.kind].label : 'Configuration'}</h2>
        {current ? <>
          <label htmlFor="config">Configuration JSON</label>
          <textarea id="config" value={draft} onChange={event => setDraft(event.target.value)} spellCheck={false} />
          <div className="actions"><button onClick={applyConfig}>Apply</button><button onClick={() => setCopied(current)}>Copy</button>
            <button disabled={graph.nodes.length === 1} onClick={remove}>Remove</button></div>
        </> : <p>Select a node to configure it. Double-click a connection to remove it.</p>}
        {copied && <button onClick={() => add(copied.kind, undefined, copied.config)}>Paste {catalog[copied.kind].label}</button>}
      </aside>
    </main>
    <section className="preview"><h2>Execution preview</h2><p role="status">{status || 'Run the workflow to inspect each step.'}</p>
      {steps.map(step => <details key={step.id}><summary>{graph.nodes.find(node => node.id === step.id)?.id} · {step.status}</summary>
        {'payload' in step && <pre>{JSON.stringify({ port: step.port, output: step.payload }, null, 2)}</pre>}
      </details>)}
    </section>
    <section className="preview" aria-labelledby="history-heading">
      <h2 id="history-heading">Run history</h2>
      {historyMessage && <p>{historyMessage}</p>}
      {history.length > 0 && <ul>{history.map(run =>
        <li key={run.id}>
          <time dateTime={run.completedAt}>{new Date(run.completedAt).toLocaleString()}</time>
          {' · '}{run.succeeded} succeeded · {run.skipped} skipped
        </li>)}</ul>}
    </section>
  </>;
}

export default function Page() {
  return <ReactFlowProvider><Editor /></ReactFlowProvider>;
}
