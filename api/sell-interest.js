import * as blob from '@vercel/blob';
import { createHandler } from '../lib/sell-interest.js';

export default {
  fetch: createHandler({ blob }),
};
