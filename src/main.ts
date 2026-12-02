import './style.css';
import { PRNG } from './engine/prng';

const root = document.getElementById('app');
if (root) {
  const rng = new PRNG(2026);
  const sample = rng.nextInt(10000);
  root.innerHTML = `
    <main class="boot-shell">
      <section class="boot-card">
        <h1>弈界牌阵 · RuneDeck</h1>
        <p>基线脚手架已就绪（确定性种子校验：${sample}）。</p>
        <p>请交给 Codex 按 AGENTS.md、SPEC.md 与 MILESTONES.md 开始实现 Milestone 1。</p>
      </section>
    </main>
  `;
}
