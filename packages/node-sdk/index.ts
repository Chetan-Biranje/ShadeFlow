import { z } from 'zod';

export const kinds = ['manual', 'set', 'condition', 'merge', 'transform'] as const;
export type Kind = typeof kinds[number];
export const catalog: Record<Kind, { label: string; description: string; config: object }> = {
  manual: { label: 'Manual Trigger', description: 'Start with a JSON payload.', config: { active: true } },
  set: { label: 'Set Variables', description: 'Assign fields in the payload.', config: { values: { status: 'ready' } } },
  condition: { label: 'Condition', description: 'Route by strict scalar equality.', config: { field: 'active', equals: true } },
  merge: { label: 'Merge', description: 'Combine active inputs in edge order.', config: {} },
  transform: { label: 'Transform JSON', description: 'Select and rename payload fields.', config: { fields: { result: 'status' } } },
};

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const jsonObject = z.record(z.string(), z.json());
export type Payload = z.infer<typeof jsonObject>;
export const workflowSchema = z.strictObject({
  version: z.literal(1),
  nodes: z.array(z.strictObject({
    id, kind: z.enum(kinds), config: jsonObject,
    position: z.strictObject({ x: z.number(), y: z.number() }),
  })).min(1).max(50),
  edges: z.array(z.strictObject({
    id, source: id, target: id, port: z.enum(['out', 'true', 'false']),
  })).max(150),
});
export type Workflow = z.infer<typeof workflowSchema>;
export type WorkflowNode = Workflow['nodes'][number];
export const configSchemas = {
  manual: jsonObject,
  set: z.strictObject({ values: jsonObject }),
  condition: z.strictObject({ field: z.string(), equals: z.union([z.string(), z.number(), z.boolean(), z.null()]) }),
  merge: z.strictObject({}),
  transform: z.strictObject({ fields: z.record(z.string(), z.string()) }),
};
