import * as blob from '@vercel/blob';
import { createSimulatorHandler } from '../lib/simulator-counts.js';

export default {
  fetch: createSimulatorHandler({ blob }),
};
