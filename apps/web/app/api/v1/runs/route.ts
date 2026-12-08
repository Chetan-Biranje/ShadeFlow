import { openRunHistory } from '../../../../../../packages/database/run-history';
import { execute } from '../../../../../../packages/workflow-engine';

const noCache = { 'Cache-Control': 'no-store' };

export function GET() {
  try {
    const history = openRunHistory();
    try {
      return Response.json({ runs: history.list() }, { headers: noCache });
    } finally {
      history.close();
    }
  } catch {
    return Response.json({ error: 'Run history is unavailable.' }, { status: 503, headers: noCache });
  }
}

export async function POST(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return Response.json({ error: 'Expected application/json.' }, { status: 415 });
  }
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: 'Request body is required.' }, { status: 400 });
  let steps: ReturnType<typeof execute>;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let body = '';
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 65_536) {
        await reader.cancel();
        return Response.json({ error: 'Workflow exceeds 64 KiB.' }, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    const input: unknown = JSON.parse(body + decoder.decode());
    steps = execute(input);
  } catch {
    return Response.json({ error: 'Invalid workflow. Check the graph and node configurations.' }, { status: 400 });
  }
  try {
    const history = openRunHistory();
    try {
      const succeeded = steps.filter(step => step.status === 'succeeded').length;
      return Response.json({ steps, run: history.record(succeeded, steps.length - succeeded) }, { headers: noCache });
    } finally {
      history.close();
    }
  } catch {
    return Response.json({ steps, historyWarning: 'Run completed, but its summary could not be saved.' }, { headers: noCache });
  }
}
