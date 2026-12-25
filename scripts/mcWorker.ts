import { parentPort, workerData } from 'node:worker_threads';
import { simulateTelemetryRun, type MonteCarloTask } from '../src/engine/ai/monteCarlo';

const tasks = workerData as MonteCarloTask[];
const results = tasks.map((task) => simulateTelemetryRun(task));
parentPort?.postMessage(results);
