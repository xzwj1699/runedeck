import { afterimageForecast,imageList } from './afterimageView';
import { bossMessages } from '../engine/combat/bosses/messages';
import { resonances } from '../engine/cards/resonances';
import type { ActionPreview } from '../engine/combat/preview';
import type { CombatState } from '../engine/combat/state';
import { reactionNames, tileNames } from '../engine/elements';
import { WIDTH } from '../engine/grid';
import type { Pos } from '../engine/types';
import { paintVitals,type VitalForecast } from './unitVitals';
import { coord } from './boardView';
import { escape, tr, type Lang } from './i18n';

const signed = (n: number) => n > 0 ? '+' + n : String(n);
export interface PreviewView {
  trajectories: string;
  badges: Map<number, string[]>;
  vitals?:VitalForecast[];
  effectTags?: Map<string,string>;
  summary: string;
}

/** Draw the engine's ordered movement log. A bouncing or swapped unit can cross the same tile twice. */
export function previewView(state: CombatState, preview: ActionPreview, lang: Lang): PreviewView {
  const t = tr(lang);
  const paths: string[] = [];
  const imagePaths:string[]=[];
  const badges = new Map<number, string[]>();
  const text: string[] = [];
  const vitals:VitalForecast[]=[];
  const effectTags=new Map<string,string>();
  const add = (pos: Pos, label: string) => {
    const index = pos.x + WIDTH * pos.y;
    const labels = badges.get(index) ?? [];
    labels.push(label);
    badges.set(index, labels);
  };
  for (const e of preview.events) {
    const shadow=afterimageForecast(state,e,lang);
    if(shadow){
      add(shadow.at,shadow.badge);
      text.push(shadow.summary);
      if(shadow.path) imagePaths.push(shadow.path);
    } else if (e.kind === 'move' && e.from && e.to) {
      paths.push(`<line x1="${e.from.x*100+50}" y1="${e.from.y*100+50}" x2="${e.to.x*100+50}" y2="${e.to.y*100+50}" marker-end="url(#trajectory-tip)"/>`);
    } else if (e.kind === 'boss' && e.detail && bossMessages[e.detail]) {
      const absorbed = e.detail === 'opening-ward' || e.detail === 'rift-limit';
      const label = bossMessages[e.detail]![lang] + (absorbed ? t(' · 抵消 ',' · prevented ') + e.amount : '');
      if(e.to) add(e.to,label);
      text.push(label);
    } else if (e.kind === 'resonance') {
      const entry=resonances.find(r=>r.id===e.detail);
      if(entry){
        const label='✦ '+entry.name[lang];
        if(e.to) add(e.to,label);
        text.push(label);
      }
    } else if (e.kind === 'backstab') {
      const target=state.units.find(u=>u.id===e.targetId || u.id===e.unitId);
      const label=t('背刺 +30%','Backstab +30%');
      if(e.to??target?.pos) add((e.to??target?.pos)!,label);
      text.push(label);
    } else if (e.kind === 'collision' && e.to) {
      const label = (e.detail === 'wall' ? t('撞墙', 'Wall') : t('相撞', 'Impact')) + ' +' + e.amount;
      const badge='✷ ' + label;
      effectTags.set(badge,e.detail==='wall'?'wall':'unit');
      add(e.to,badge);
      text.push(coord(e.to) + ' ' + label);
    } else if (e.kind === 'status' && e.detail === 'detonate-construct' && e.to) {
      const label = t('引爆','Detonate') + ' ' + e.amount;
      add(e.to,'✷ '+label);
      text.push(coord(e.to)+' '+label);
    } else if (e.kind === 'reaction' && e.to) {
      const entry = Object.entries(reactionNames).find(([id]) => id === e.detail)?.[1];
      if (entry) {
        const badge='✧ '+entry[lang];
        effectTags.set(badge,e.detail!);
        add(e.to,badge);
        text.push(coord(e.to) + ' ' + entry[lang]);
      }
    }
  }
  // Immunity, a ward, or full Block can leave HP unchanged. Show the zero explicitly.
  const untouchedHp = new Set(preview.events.filter(e => e.kind==='damage' && e.amount===0).map(e=>e.unitId));
  for (const id of untouchedHp) {
    if (preview.units.some(delta => delta.id===id && delta.hpDelta)) continue;
    const unit = state.units.find(u=>u.id===id);
    if (unit) text.push(unit.name[lang] + t(' 生命 ',' HP ') + unit.hp + '→' + unit.hp);
  }
  for (const summoned of preview.summons ?? []) {
    const label = t('召唤','Summon') + ' ' + summoned.name[lang] + ' · ' + summoned.hp + ' HP';
    add(summoned.pos,'+ '+summoned.name[lang]);
    text.push(coord(summoned.pos)+' '+label);
  }
  for (const delta of preview.units) {
    const unit = state.units.find(u => u.id === delta.id);
    if (!unit) continue;
    if(delta.hpDelta || delta.blockDelta) vitals.push({cell:delta.from.x+WIDTH*delta.from.y,hp:unit.hp,afterHp:unit.hp+delta.hpDelta,
      maxHp:unit.maxHp,block:unit.block,afterBlock:unit.block+delta.blockDelta,lethal:delta.lethal});
    const changes: string[] = [];
    const lethal = unit.kind === 'construct' ? t('机关报废','Destroyed') : unit.kind === 'hero' ? t('阵亡','Defeated') : t('斩杀','Lethal');
    if (delta.chargeDelta) {
      const before = unit.charge ?? 0;
      changes.push(t('过载','Charge')+' '+before+'→'+(before+delta.chargeDelta));
      add(delta.from,'ϟ '+signed(delta.chargeDelta));
    }
    if (delta.hpDelta) {
      const hits = preview.events.flatMap(e => e.kind === 'damage' && e.unitId === delta.id && e.amount ? [e.amount] : []);
      const breakdown = hits.length > 1 && hits.reduce((total, hit) => total + hit, 0) === -delta.hpDelta
        ? ' (' + hits.join(' + ') + ')' : '';
      changes.push(t('生命', 'HP') + ' ' + unit.hp + '→' + (unit.hp + delta.hpDelta) + breakdown);
      add(delta.from, delta.lethal ? '☠ '+lethal : signed(delta.hpDelta) + ' HP');
    }
    if (delta.blockDelta) {
      changes.push(t('格挡', 'Block') + ' ' + unit.block + '→' + (unit.block + delta.blockDelta));
      add(delta.from, '◇ ' + signed(delta.blockDelta));
    }
    if (delta.from.x !== delta.to.x || delta.from.y !== delta.to.y) changes.push(coord(delta.from) + '→' + coord(delta.to));
    const statuses = { burn: t('灼烧', 'Burn'), chill: t('冰缓','Chill'), poison: t('中毒','Poison'), vulnerable: t('易伤','Vulnerable') };
    for (const status of ['burn','chill','poison','vulnerable'] as const) {
      const a = delta.statusBefore?.[status] ?? 0, b = delta.statusAfter?.[status] ?? 0;
      if (a !== b) changes.push(statuses[status] + ' ' + a + '→' + b);
    }
    if (delta.lethal) changes.push(lethal);
    if (changes.length) text.push(unit.name[lang] + ' ' + changes.join(' / '));
  }
  for (const tile of preview.tiles) {
    const after = tileNames[tile.after][lang];
    add(tile.pos, '→ ' + after);
    text.push(coord(tile.pos) + ' ' + tileNames[tile.before][lang] + '→' + after);
  }
  const drawn = preview.events.filter(e => e.kind === 'draw').reduce((n,e) => n + (e.amount ?? 0), 0);
  if (drawn) text.push(t('抽牌','Draw') + ' +' + drawn);
  if(preview.drawnCards) text.push(t('抽到 ','Drawn ')+(preview.drawnCards.map(c=>c.name[lang]).join(' / ')||'0'));
  for(const card of preview.upgradedCards??[]){
    const before=state.hand.find(c=>c.id===card.id && !c.upgraded);
    const rule=before && before.cost===0?t('，额外格挡 +3',', +3 Block'):'';
    text.push(t('本战升级 ','Upgraded for battle ')+card.name[lang]+t('（费用 ',' (cost ')+(before?.cost??card.cost)+'→'+card.cost+rule+t('）',')'));
  }
  if(preview.charmEchoAfter!==undefined) text.push(preview.charmEchoAfter?
    t('待用回响：下一张牌重复结算，伤害和格挡为 60%。','Echo ready: the next card repeats at 60% damage and Block.'):t('待用回响已消耗','Echo consumed'));
  if (preview.landingStrikeAfter!==undefined) {
    text.push(t('待用穿甲加伤','Next piercing hit bonus')+' '+(state.landingStrike??0)+'→'+preview.landingStrikeAfter);
  }
  if(preview.generatedCard){
    const {card,pile}=preview.generatedCard;
    const location=pile==='hand'?t('加入手牌','to hand'):t('加入抽牌堆','to draw pile');
    text.push(t('熔炉生成','Crucible forges')+' '+card.name[lang]+' · '+card.cost+t(' 能量',' Energy')+' · '+location);
  }
  if (preview.afterimagesAfter) text.push(imageList(preview.afterimagesAfter,lang));
  if (preview.freeStepsDelta) text.push(t('步数','Steps')+' '+signed(preview.freeStepsDelta));
  if (preview.goldDelta) text.push(t('金币','Gold') + ' ' + signed(preview.goldDelta));
  text.push(t('能量','Energy') + ' ' + state.energy + '→' + (state.energy + preview.energyDelta));
  paths.push(...imagePaths);
  const trajectories = paths.length ? `<svg class="trajectory" viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="trajectory-tip" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="m0 0 9 4.5L0 9Z"/></marker><marker id="afterimage-tip" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="8" refX="8" refY="4" orient="auto"><path fill="#a9f1da" d="m0 0 8 4-8 4Z"/></marker></defs>${paths.join('')}</svg>` : '';
  return { trajectories, badges, effectTags, vitals, summary: text.join(' · ') };
}
export function paintPreview(root: HTMLElement, view?: PreviewView): void {
  root.querySelectorAll('.forecast,.trajectory').forEach(el => el.remove());
  paintVitals(root,view?.vitals);
  if (!view) return;
  if (view.trajectories) root.querySelector('.grid')?.insertAdjacentHTML('beforeend', view.trajectories);
  for (const [i, labels] of view.badges) {
    root.querySelector(`[data-cell="${i}"]`)?.insertAdjacentHTML('beforeend', `<span class="forecast" aria-hidden="true">${labels.map(s => `<b${view.effectTags?.has(s)?' data-preview-effect="'+escape(view.effectTags.get(s)!)+'"':''}${s.startsWith('✦ ')?' class="resonance-impact"':s.startsWith('◴ ')?' class="afterimage-impact"':''}>${escape(s)}</b>`).join('')}</span>`);
  }
}
