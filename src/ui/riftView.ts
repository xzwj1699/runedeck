import type { Text } from '../engine/types';
import { riftKeys, type RiftKey } from '../engine/run/mapGen';
import { availableNodes, canClaimKey, type RunState } from '../engine/run/runState';
import { relicCatalog } from '../engine/relics/catalog';
import { cardBody } from './resonanceView';
import { cardArt } from './cardArt';
import { cardName, printedCost, sigilList } from './handView';
import { escape, tr, type Lang } from './i18n';
import { rangeBadge } from './spatialView';

const keys:Record<RiftKey,{name:Text;source:Text;shape:string}>={
  red:{name:{zh:'红钥匙',en:'Red Key'},source:{zh:'击败精英后可额外领取。',en:'Claim after an elite victory, alongside its rewards.'},shape:'<path d="m8 2 5 5-5 5-5-5Z"/>'},
  blue:{name:{zh:'蓝钥匙',en:'Blue Key'},source:{zh:'在宝藏房以本房遗物换取，仍可带走金币。',en:'Trade the treasure room’s relic for this key and keep its gold.'},shape:'<circle cx="8" cy="7" r="5"/>'},
  gold:{name:{zh:'金钥匙',en:'Gold Key'},source:{zh:'花费篝火的一次行动领取。',en:'Spend your Campfire action to collect this key.'},shape:'<path d="M5 2h6l3 5-3 5H5L2 7Z"/>'},
};

export const keyName=(key:RiftKey,lang:Lang):string=>keys[key].name[lang];

function keyIcon(key:RiftKey):string {
  return `<svg class="key-icon ${key}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">${keys[key].shape}<path d="m11 11 10 10m-6-6 3-3m0 6 3-3"/></svg>`;
}
export function keyRing(run:RunState,lang:Lang):string {
  const held=run.keys??[],t=tr(lang);
  return `<details class="key-ring"><summary>${t('秘钥','Keys')} ${held.length}/3 ${riftKeys.map(k=>`<i class="${held.includes(k)?'owned':''}">${keyIcon(k)}</i>`).join('')}</summary>
    <div><p>${t('集齐三把秘钥，第三幕胜利后可开启隐藏第四幕。','Gather all three keys to open the hidden fourth act after defeating the Act III boss.')}</p><ul>${riftKeys.map(k=>`<li data-rift-key="${k}" data-held="${held.includes(k)}">${keyIcon(k)}<span><strong>${keys[k].name[lang]} · ${held.includes(k)?t('已持有','Held'):t('未取得','Missing')}</strong><small>${keys[k].source[lang]}</small></span></li>`).join('')}</ul></div></details>`;
}

export function keyChoice(run:RunState,key:RiftKey,lang:Lang):string {
  if(!canClaimKey(run,key)) return '';
  const t=tr(lang);
  const relic=run.reward?.relic && relicCatalog.get(run.reward.relic);
  const label=key==='red'?t('额外领取红钥匙','Claim the bonus Red Key'):key==='gold'?t('用营地行动领取金钥匙','Spend the Campfire action for the Gold Key'):t('用宝藏遗物换蓝钥匙','Trade the treasure relic for the Blue Key');
  const detail=key==='red'?t('领取后仍可正常选牌并取得金币和遗物。','You can still choose a card and collect the gold and relic.'):key==='gold'?t('领取后离开营地，本次无法再休息、升级或融合。','Leave the camp after claiming it. This uses the action for resting, upgrading or fusing.'):
    t('留下','Leave ')+(relic?escape(relic.name[lang]):t('本房遗物','the relic'))+t('，带走 ',' and keep ')+(run.reward?.gold??0)+t(' 金币并返回星图。',' gold before returning to the map.');
  return `<button data-key="${key}" class="key-choice">${keyIcon(key)}<span><strong>${label}</strong><small>${detail}</small></span></button>`;
}

/** The card selection is a draft. Both routes redeem the same reward exactly once, through takeReward. */
export function riftGate(run:RunState,lang:Lang,index:number|null):string {
  const t=tr(lang),cards=run.reward?.cards??[],card=index===null?undefined:cards[index];
  return `<section class="rift-gate"><h2>${t('三钥齐聚','Three keys gathered')}</h2><p>${t('可在此完成三幕远征，或带着战利品进入第四幕「弈界本源」，挑战裂隙主宰。','Complete the three-act expedition here, or take your rewards into Act IV, Origin of the Rift, to face the Rift Sovereign.')}</p>
    <label>${t('卡牌奖励','Card reward')}<select data-rift-card><option value="skip" ${!card?'selected':''}>${t('跳过选牌','Skip card')}</option>${cards.map((c,i)=>`<option value="${i}" ${i===index?'selected':''}>${escape(c.name[lang])} · ${printedCost(c)}</option>`).join('')}</select></label>
    ${card?`<div class="rift-reward-preview" aria-live="polite">${cardArt(card)}<strong>${cardName(card,lang)}</strong>${rangeBadge(card,lang)}<small>${cardBody(card,lang)}</small>${sigilList(card,lang)}</div>`:''}
    <div class="rift-routes"><button data-ending="standard">${t('领取奖励，三幕凯旋','Claim rewards and finish Act III')}</button><button data-ending="rift" class="primary">${t('领取奖励，开启第四幕','Claim rewards and open Act IV')}</button></div></section>`;
}
export function riftMap(run:RunState,lang:Lang,bossPreview:string):string {
  const t=tr(lang),node=run.map[0];
  const canEnter=availableNodes(run).some(n=>n.id===node.id);
  return `<div class="encounter-head"><div><p class="act-line"><span></span>${t('第四幕 · 隐藏路线','Act IV · Hidden route')}</p><h1>${t('弈界本源','Origin of the Rift')}</h1></div>${bossPreview}</div><section class="panel rift-map"><div class="rift-map-intro"><h2>${t('裂隙之门','Gate of the Rift')}</h2><p>${t('三把秘钥开启了最后一间棋室。击败裂隙主宰可达成真结局。','The three keys have opened the final chamber. Defeat the Rift Sovereign to claim the true ending.')}</p></div><button class="primary" data-node="${escape(node.id)}" data-room-type="boss" ${canEnter?'data-map-anchor':'disabled'}>${t('挑战裂隙主宰','Challenge the Rift Sovereign')}</button></section>`;
}
