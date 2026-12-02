import { heroes } from '../engine/heroes';
import { createCustomRun,customRules,exportCustom,importCustom,type CustomConfig } from '../engine/run/custom';
import type { RunState } from '../engine/run/runState';
import { escape,tr,type Lang } from './i18n';
import './customSetup.css';

export function customSummary(run:RunState,lang:Lang):string {
  if(!run.custom) return '';
  const names=customRules.filter(rule=>run.custom?.includes(rule.id)).map(rule=>escape(rule.name[lang]));
  const t=tr(lang);
  return `<details class="custom-strip"><summary>${t('自定义远征','Custom expedition')} · ${names.length} ${t('项变律','modifiers')}</summary><p>${names.join(' · ') || t('基础规则','Base rules')}</p><label>${t('开局分享码','Starting setup code')}<input data-custom-run-code readonly value="${exportCustom({seed:run.seed,hero:run.hero,mutators:run.custom})}"></label></details>`;
}

export function createCustomSetup(root:HTMLElement,lang:()=>Lang,redraw:()=>void,start:(run:RunState)=>void) {
  let config:CustomConfig={seed:0,hero:'vanguard',mutators:[]};
  let seed='0',code='',invalid=false;
  const draftKey='runedeck.custom-setup.v1';
  function remember() {
    try {sessionStorage.setItem(draftKey,JSON.stringify({config:exportCustom(config),seed,code}));} catch { /* Keep editing in memory. */ }
  }
  function restore() {
    try {
      const draft:unknown=JSON.parse(sessionStorage.getItem(draftKey)??'null');
      if(draft && typeof draft==='object' && 'config' in draft && typeof draft.config==='string' &&
          'seed' in draft && typeof draft.seed==='string' && 'code' in draft && typeof draft.code==='string'){
        const parsed=importCustom(draft.config);
        if(parsed){config=parsed;seed=draft.seed;code=draft.code;return;}
      }
    } catch { /* An incomplete draft can be restarted. */ }
    open('');
  }
  const focus=(selector:string)=>root.querySelector<HTMLElement>(selector)?.focus({preventScroll:true});
  function open(initialSeed:string) {
    config={seed:initialSeed?Number(initialSeed):crypto.getRandomValues(new Uint32Array(1))[0],hero:'vanguard',mutators:[]};
    seed=String(config.seed);code='';invalid=false;remember();
  }
  function view():string {
    const t=tr(lang()),l=lang();
    return `<section class="custom-setup"><h1>${t('自定义远征','Custom expedition')}</h1><p>${t('组合变律，分享同一起点。自定义远征使用独立存档，进阶与每日成绩保留在标准模式。','Combine modifiers and share the same starting position. Custom expeditions use a separate, unranked save.')}</p>
      <div class="custom-fields"><label>${t('英雄','Hero')}<select data-custom-hero>${heroes.map(h=>`<option value="${h.id}" ${config.hero===h.id?'selected':''}>${escape(h.name[l])}</option>`).join('')}</select></label>
      <label>${t('远征种子','Expedition seed')}<input type="number" data-custom-seed min="0" max="4294967295" step="1" required value="${escape(seed)}"></label></div>
      <fieldset><legend>${t('选取变律','Choose modifiers')}</legend><div class="custom-rules">${customRules.map(r=>`<label><input type="checkbox" data-custom-rule="${r.id}" ${config.mutators.includes(r.id)?'checked':''}><span><strong>${escape(r.name[l])}</strong><small>${escape(r.description[l])}</small></span></label>`).join('')}</div></fieldset>
      <label class="custom-code">${t('开局分享码','Starting setup code')}<textarea rows="2" spellcheck="false" data-custom-code placeholder="RC1:">${escape(code)}</textarea></label>
      <p role="status" data-custom-error>${invalid?t('代码无效，请检查 RC1 分享码。','Invalid RC1 setup code.'):''}</p>
      <div class="custom-actions"><button data-custom-export>${t('生成开局码','Export setup')}</button><button data-custom-import>${t('载入开局码','Import setup')}</button><button class="primary" data-custom-start>${t('开始自定义远征','Start custom expedition')}</button><button data-home>${t('返回','Back')}</button></div></section>`;
  }
  root.addEventListener('input',event=>{
    const field=event.target;
    if(field instanceof HTMLTextAreaElement && 'customCode' in field.dataset) {code=field.value;remember();return;}
    if(field instanceof HTMLInputElement && 'customSeed' in field.dataset) seed=field.value;
    else if(field instanceof HTMLSelectElement && 'customHero' in field.dataset) {
      const hero=heroes.find(h=>h.id===field.value);if(hero) config.hero=hero.id;
    } else if(field instanceof HTMLInputElement && field.dataset.customRule) {
      config.mutators=customRules.filter(r=>r.id===field.dataset.customRule?field.checked:config.mutators.includes(r.id)).map(r=>r.id);
    } else return;
    code='';invalid=false;remember();
    const box=root.querySelector<HTMLTextAreaElement>('[data-custom-code]');if(box) box.value='';
    root.querySelector('[data-custom-error]')?.replaceChildren();
  });
  function click(button:HTMLButtonElement):boolean {
    const d=button.dataset;
    if('customImport' in d) {
      const parsed=importCustom(code);
      invalid=!parsed;
      if(parsed){config=parsed;seed=String(parsed.seed);code=exportCustom(config);}
      remember();redraw();focus(parsed?'[data-custom-start]':'[data-custom-code]');return true;
    }
    if(!('customStart' in d || 'customExport' in d)) return false;
    const field=root.querySelector<HTMLInputElement>('[data-custom-seed]');
    if(!field?.reportValidity()) return true;
    config.seed=Number(seed);
    if('customStart' in d) start(createCustomRun(config));
    else {
      code=exportCustom(config);invalid=false;remember();redraw();focus('[data-custom-code]');
      root.querySelector<HTMLTextAreaElement>('[data-custom-code]')?.select();
    }
    return true;
  }
  return {open,restore,view,click};
}
