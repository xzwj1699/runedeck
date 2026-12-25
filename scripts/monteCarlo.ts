import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { Worker } from 'node:worker_threads';
import type { HeroId } from '../src/engine/cards/types';
import {
  aggregateMonteCarlo,
  renderHtmlReport,
  renderMarkdownReport,
  type DraftPolicy,
  type MonteCarloTask,
  type TelemetryRun,
} from '../src/engine/ai/monteCarlo';
import { PRNG } from '../src/engine/prng';

const args = process.argv.slice(2);
const numArg = (flag: string, fallback: number): number => {
  const hit = args.find((a) => a.startsWith(`${flag}=`));
  return hit ? Number(hit.slice(flag.length + 1)) : fallback;
};

const totalTarget = numArg('--runs', 1200);
// Default to gentle 4-worker cap on laptops; pass --workers=N on dedicated servers
const workersCount = Math.max(1, Math.min(numArg('--workers', Math.min(4, Math.max(1, Math.floor(os.cpus().length / 4)))), 64));
const strArg = (flag: string): string | undefined => {
  const hit = args.find((a) => a.startsWith(`${flag}=`));
  return hit ? hit.slice(flag.length + 1) : undefined;
};
const outDir = path.resolve(strArg('--out-dir') ?? path.resolve(process.cwd(), 'reports'));
const prebuiltWorker = strArg('--worker-bundle');

const heroes: HeroId[] = ['vanguard', 'elementalist', 'artificer', 'chronoblade'];
const ascensions = [0, 5, 10];
const policies: DraftPolicy[] = ['planner', 'explore'];

// Build balanced task grid across 4 heroes x 3 ascensions x 2 policies (= 24 cohorts)
const tasks: MonteCarloTask[] = [];
const rng = new PRNG(0x20261225);
const seedsPerCohort = Math.max(1, Math.ceil(totalTarget / (heroes.length * ascensions.length * policies.length)));

for (const ascension of ascensions) {
  for (const policy of policies) {
    const cohortSeeds = Array.from({ length: seedsPerCohort }, () => rng.nextU32());
    for (const hero of heroes) {
      for (const seed of cohortSeeds) {
        if (tasks.length < totalTarget) {
          tasks.push({ seed, hero, ascension, policy, expedition: 'standard' });
        }
      }
    }
  }
}

// Bundle worker once via esbuild (installed with Vite) unless --worker-bundle is prebuilt
const tmpBundle = prebuiltWorker ? path.resolve(prebuiltWorker) : path.join(os.tmpdir(), `runedeck-mc-worker-${process.pid}.mjs`);
if (!prebuiltWorker) {
  const esbuildBin = path.resolve(process.cwd(), 'node_modules/.bin/esbuild');
  execFileSync(esbuildBin, [
    path.resolve(process.cwd(), 'scripts/mcWorker.ts'),
    '--bundle',
    '--platform=node',
    '--format=esm',
    '--target=node22',
    `--outfile=${tmpBundle}`,
  ]);
}

const chunkSize = Math.ceil(tasks.length / workersCount);
const chunks: MonteCarloTask[][] = [];
for (let i = 0; i < tasks.length; i += chunkSize) {
  chunks.push(tasks.slice(i, i + chunkSize));
}

console.log(
  `[RuneDeck MC] Launching ${tasks.length.toLocaleString()} expeditions across ${chunks.length} worker threads ` +
    `(${heroes.length} heroes × ${ascensions.length} ascensions × ${policies.length} draft policies)...`
);

const t0 = performance.now();
const allResults: TelemetryRun[] = [];

try {
  const settled = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise<TelemetryRun[]>((resolve, reject) => {
          const w = new Worker(tmpBundle, { workerData: chunk });
          w.on('message', (msg: TelemetryRun[]) => resolve(msg));
          w.on('error', reject);
          w.on('exit', (code) => {
            if (code !== 0) reject(new Error(`Worker exited with code ${code}`));
          });
        })
    )
  );
  for (const part of settled) allResults.push(...part);
} finally {
  if (!prebuiltWorker) {
    try {
      rmSync(tmpBundle, { force: true });
    } catch {
      // ignore
    }
  }
}

const elapsedSec = (performance.now() - t0) / 1000;
const summary = aggregateMonteCarlo(allResults);

mkdirSync(outDir, { recursive: true });
const mdPath = path.join(outDir, 'monte-carlo-balance.md');
const htmlPath = path.join(outDir, 'monte-carlo-balance.html');
const jsonPath = path.join(outDir, 'monte-carlo-balance.json');

writeFileSync(mdPath, renderMarkdownReport(summary, elapsedSec), 'utf-8');
writeFileSync(htmlPath, renderHtmlReport(summary, elapsedSec), 'utf-8');
writeFileSync(jsonPath, JSON.stringify({ elapsedSec, ...summary }, null, 2), 'utf-8');

console.log(
  `[RuneDeck MC] Completed ${summary.totalRuns.toLocaleString()} runs (${summary.totalBattles.toLocaleString()} battles, ` +
    `${summary.totalTurns.toLocaleString()} turns) in ${elapsedSec.toFixed(1)}s ` +
    `(${Math.round(summary.totalRuns / elapsedSec)} runs/s | guard failures: ${summary.guardFailures})`
);
console.log(`  Markdown : ${mdPath}`);
console.log(`  HTML     : ${htmlPath}`);
console.log(`  JSON     : ${jsonPath}`);
