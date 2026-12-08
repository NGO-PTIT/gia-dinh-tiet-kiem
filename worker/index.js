import { neon } from '@neondatabase/serverless';
import { createWorker } from './handler.js';

export default createWorker(neon);
