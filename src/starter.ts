import { execute } from '../packages/workflow-engine';
import starter from '../templates/starter.json';

export function runStarter() {
  return execute(starter);
}
