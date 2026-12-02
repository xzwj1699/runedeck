import {copyCard,type Card} from './types';

export function canUpgrade(card:Card):boolean {
  return !card.temporary && !card.upgraded && card.type!=='status' && card.type!=='curse';
}
export function upgradeCard(original:Card):Card {
  const card=copyCard(original);
  card.upgraded=true;
  card.name={zh:card.name.zh+'＋',en:card.name.en+'+'};
  if(card.cost>0) card.cost--;
  else {
    card.effects.push({kind:'BLOCK',amount:3});
    card.description.zh+=' 获得 3 点格挡。';
    card.description.en+=' Gain 3 Block.';
  }
  return card;
}
