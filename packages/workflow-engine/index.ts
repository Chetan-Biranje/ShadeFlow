import { configSchemas, workflowSchema, type Payload, type WorkflowNode } from '../node-sdk';

export function compile(input: unknown) {
  const workflow = workflowSchema.parse(input);
  const byId = new Map(workflow.nodes.map(node => [node.id, node]));
  const outgoing = new Map(workflow.nodes.map(node => [node.id, [] as typeof workflow.edges]));
  const incoming = new Map(workflow.nodes.map(node => [node.id, [] as typeof workflow.edges]));
  if (byId.size !== workflow.nodes.length || new Set(workflow.edges.map(edge => edge.id)).size !== workflow.edges.length) {
    throw new Error('Node and edge IDs must be unique.');
  }
  const edgeKeys = new Set<string>();
  for (const edge of workflow.edges) {
    const source = byId.get(edge.source);
    if (!source || !byId.has(edge.target)) throw new Error('Connection references a missing node.');
    if ((source.kind === 'condition') === (edge.port === 'out')) throw new Error('Invalid output port.');
    const key = JSON.stringify([edge.source, edge.port, edge.target]);
    if (edgeKeys.has(key)) throw new Error('Duplicate connection.');
    edgeKeys.add(key);
    outgoing.get(edge.source)!.push(edge);
    incoming.get(edge.target)!.push(edge);
  }
  if (workflow.nodes.filter(node => node.kind === 'manual').length !== 1) {
    throw new Error('Add exactly one Manual Trigger.');
  }
  for (const node of workflow.nodes) {
    if (!configSchemas[node.kind].safeParse(node.config).success) throw new Error('Invalid configuration for ' + node.id);
    const degree = incoming.get(node.id)!.length;
    if (node.kind === 'manual' ? degree !== 0 : degree === 0 || (degree > 1 && node.kind !== 'merge')) {
      throw new Error('Every step needs one input. Use Merge for multiple inputs.');
    }
  }
  const pending = new Map([...incoming].map(([id, edges]) => [id, edges.length]));
  const order = workflow.nodes.filter(node => pending.get(node.id) === 0);
  for (const node of order) {
    for (const edge of outgoing.get(node.id)!) {
      const remaining = pending.get(edge.target)! - 1;
      pending.set(edge.target, remaining);
      if (remaining === 0) order.push(byId.get(edge.target)!);
    }
  }
  if (order.length !== byId.size) throw new Error('Workflow contains a cycle.');
  return { order, incoming };
}

type Output = { payload: Payload; port: 'out' | 'true' | 'false' };

function executeNode(node: WorkflowNode, inputs: Payload[]): Output {
  const payload = inputs[0] ?? {};
  switch (node.kind) {
    case 'manual':
      return { payload: node.config, port: 'out' };
    case 'set':
      return { payload: { ...payload, ...configSchemas.set.parse(node.config).values }, port: 'out' };
    case 'condition': {
      const { field, equals } = configSchemas.condition.parse(node.config);
      return { payload, port: Object.hasOwn(payload, field) && payload[field] === equals ? 'true' : 'false' };
    }
    case 'merge':
      return { payload: inputs.reduce((merged, input) => ({ ...merged, ...input }), {}), port: 'out' };
    case 'transform':
      return {
        payload: Object.fromEntries(Object.entries(configSchemas.transform.parse(node.config).fields)
          .filter(([, source]) => Object.hasOwn(payload, source))
          .map(([target, source]) => [target, payload[source]])),
        port: 'out',
      };
  }
}

export function execute(input: unknown) {
  const { order, incoming } = compile(input);
  const outputs = new Map<string, Output>();
  return order.map(node => {
    const inputs = incoming.get(node.id)!.flatMap(edge => {
      const output = outputs.get(edge.source);
      return output?.port === edge.port ? [output.payload] : [];
    });
    if (node.kind !== 'manual' && inputs.length === 0) return { id: node.id, status: 'skipped' as const };
    const output = executeNode(node, inputs);
    outputs.set(node.id, output);
    return { id: node.id, status: 'succeeded' as const, ...output };
  });
}
