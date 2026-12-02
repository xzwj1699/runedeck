import type {Card} from '../engine/cards/types';

type Frame='common'|'uncommon'|'rare'|'fused'|'mythic';
interface Border {rim:string;ornaments:string;color:string}

const corners=(shape:string)=>[ '', 'translate(150) scale(-1 1)', 'translate(0 68) scale(1 -1)', 'translate(150 68) scale(-1)' ]
  .map(transform=>transform?'<g transform="'+transform+'">'+shape+'</g>':shape).join('');
const borders:Record<Frame,Border>={
  common:{color:'#a29a80',rim:'M3 3h144v62H3Z',
    ornaments:corners('<path d="M6 12V6h7" opacity=".8"/>')},
  uncommon:{color:'#a5c7bc',rim:'M2 11 11 2h128l9 9v46l-9 9H11l-9-9Z',
    ornaments:corners('<path d="M5 17v-5l7-7h7"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/>')},
  rare:{color:'#e7c677',rim:'M2 17 6 13V7h7l5-5h114l5 5h7v6l4 4v34l-4 4v6h-7l-5 5H18l-5-5H6v-6l-4-4Z',
    ornaments:corners('<path d="m5 22 7-8-1-4 5 1 7-6m-9 7 6-1-2 4-5 1Z"/><path d="m19 5 8-2h7"/>')},
  fused:{color:'#e4c493',rim:'M2 17 17 2h114l17 15v34l-15 15H17L2 51Z',
    ornaments:'<path stroke="#9ed3ca" stroke-width="2" d="M5 24 23 6h27l5-3m40 62 7-4h26l17-17"/><path stroke="#e1adc0" stroke-width="2" d="m5 44 17 17h28l6 4m39-62 7 3h27l16 17"/><path d="m53 5 7-3m30 64 7-4"/>',
  },
  mythic:{color:'#f4d18a',rim:'M2 18 9 11V7h6l5-5h43l5 3h14l5-3h43l5 5h6v4l7 7v32l-7 7v4h-6l-5 5H87l-5-3H68l-5 3H20l-5-5H9v-4l-7-7Z',
    ornaments:corners('<path d="m5 24 8-8-1-5 6 1 8-7h12m-21 9 2 6 8-9-6 2Z" fill="#715535"/><path d="m8 25 7-6"/>')+
      '<path fill="#f7daa0" d="m66 2 5 3 4-4 4 4 5-3-4 6H70Z m2 64 7-4 7 4-7-1Z"/>'},
};

export function cardFrameTier(card:Card):Frame {
  return card.mythic?'mythic':card.rarity==='starter'?'common':card.rarity;
}

export function cardBorder(tier:Frame):string {
  const {rim,ornaments,color}=borders[tier];
  return '<g data-frame-engraving="'+tier+'" fill="none" color="'+color+'" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"><path d="'+rim+'"/>'+ornaments+'</g>';
}
