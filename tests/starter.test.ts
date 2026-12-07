import { expect, it } from 'vitest';
import { runStarter } from '../src/starter';

it('runs the starter workflow and previews the active and skipped branches', () => {
  const steps = runStarter();
  expect(steps.find(step => step.id === 'ready')).toMatchObject({
    status: 'succeeded',
    payload: { status: 'ready' },
  });
  expect(steps.find(step => step.id === 'paused')).toMatchObject({ status: 'skipped' });
});
