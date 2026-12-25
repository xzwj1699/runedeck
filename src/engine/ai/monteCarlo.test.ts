import { describe, expect, it } from 'vitest';
import {
  aggregateMonteCarlo,
  renderHtmlReport,
  renderMarkdownReport,
  simulateTelemetryRun,
  twoPropZ,
  wilsonCI,
} from './monteCarlo';

describe('monteCarlo balance telemetry', () => {
  it('computes bounded Wilson 95% CI and two-proportion Z-score', () => {
    const [lo, hi] = wilsonCI(50, 100);
    expect(lo).toBeGreaterThan(0.39);
    expect(hi).toBeLessThan(0.61);
    expect(wilsonCI(0, 0)).toEqual([0, 0]);
    expect(twoPropZ(80, 100, 40, 100)).toBeGreaterThan(5);
  });

  it('runs both planner and explore policies cleanly without guard failures', () => {
    const planner = simulateTelemetryRun({
      seed: 1001,
      hero: 'vanguard',
      ascension: 0,
      policy: 'planner',
      expedition: 'standard',
    });
    const explore = simulateTelemetryRun({
      seed: 1002,
      hero: 'artificer',
      ascension: 0,
      policy: 'explore',
      expedition: 'standard',
    });

    expect(['victory', 'defeat']).toContain(planner.outcome);
    expect(['victory', 'defeat']).toContain(explore.outcome);
    expect(planner.encounters.length).toBeGreaterThan(0);
    expect(explore.ownedCards.length).toBeGreaterThan(0);
    expect(explore.relics.length).toBeGreaterThan(0);
  });

  it('aggregates runs and renders Markdown + HTML reports', () => {
    const samples = [101, 102, 103, 104].flatMap((seed) => [
      simulateTelemetryRun({ seed, hero: 'vanguard', ascension: 0, policy: 'planner', expedition: 'standard' }),
      simulateTelemetryRun({ seed, hero: 'elementalist', ascension: 0, policy: 'explore', expedition: 'standard' }),
    ]);
    const agg = aggregateMonteCarlo(samples);
    expect(agg.totalRuns).toBe(8);
    expect(agg.cohorts.length).toBe(2);
    expect(agg.cards.length).toBeGreaterThan(20);
    expect(agg.relics.length).toBeGreaterThan(20);

    const md = renderMarkdownReport(agg, 1.2);
    const html = renderHtmlReport(agg, 1.2);
    expect(md).toContain('RuneDeck Monte Carlo Balance Report');
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('Monte Carlo Balance Telemetry');
  });
});
