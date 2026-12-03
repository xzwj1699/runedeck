import { beltCapacity, isCharmId } from '../charms/catalog';
import { heroes as heroRegistry } from '../heroes';
import { allCards } from '../cards/catalog';
import { rangeNames } from '../cards/range';
import { resonanceCatalog } from '../cards/resonances';
import type { Card } from '../cards/types';
import { sigilIds } from '../cards/sigils';
import { constructKinds } from '../combat/constructs';
import { affixes, intentKinds } from '../combat/enemies/intentGeometry';
import { inBounds } from '../board';
import { tileNames } from '../terrain';
import { relicCatalog } from '../relics/catalog';
import { dailyChallenge, validDailyDate } from './challenges';
import { validCustomRules } from './customRules';
import { events } from './events';
import { riftKeys, roomNames } from './mapGen';
import type { RunState } from './runState';

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const string = (value: unknown): value is string => typeof value === 'string';
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const list = (value: unknown, predicate: (entry: unknown) => boolean): value is unknown[] =>
  Array.isArray(value) && value.every(predicate);
const between = (value: unknown, min: number, max: number): value is number => integer(value) && value >= min && value <= max;
const localized = (value: unknown) => record(value) && string(value.zh) && string(value.en);
const option = (value: unknown, values: readonly string[]) => string(value) && values.includes(value);
const position = (value: unknown) => record(value) && integer(value.x) && integer(value.y) && inBounds({ x: value.x, y: value.y });
const heroes = heroRegistry.map(hero => hero.id);
const rules = ['SELF', 'ANY_ENEMY', 'ANY_CONSTRUCT', 'AFTERIMAGE_TILE', 'ANY_TILE', 'EMPTY_TILE', 'ADJACENT', 'ROW', 'DIRECTION', 'NONE'];
const kinds = new Set(allCards.flatMap(card => card.effects.map(step => String(step.kind))));
const tiles = Object.keys(tileNames);
const ranges = Object.keys(rangeNames);
const optionalBoolean = (value: unknown) => value === undefined || typeof value === 'boolean';
const rangeFields = (value: Record<string, unknown>) =>
  (value.range === undefined || option(value.range, ranges)) && optionalBoolean(value.linePierce) && optionalBoolean(value.lob);

export function isSavedCard(value: unknown): value is Card {
  if (!record(value) || !string(value.id) || !localized(value.name) || !localized(value.description)) return false;
  const shard = value.id === 'time-shard';
  const glimmer = value.id === 'glimmer-turret-card';
  if (shard && !(value.temporary === true && value.type === 'status' && value.rarity === 'common' &&
      value.cost === 1 && value.hero === 'neutral' && value.targeting === 'SELF' && value.range === 'AROUND_HERO' &&
      Array.isArray(value.effects) && !value.effects.length && Array.isArray(value.sigils) && !value.sigils.length &&
      !value.fusedFrom && !value.upgraded && integer(value.shardDue) && value.shardDue >= 1)) return false;
  if (glimmer && !(value.temporary === true && value.type === 'construct' && value.rarity === 'starter' &&
      value.cost === 0 && value.hero === 'artificer' && value.targeting === 'EMPTY_TILE' && value.range === 'GLOBAL' &&
      Array.isArray(value.effects) && value.effects.length === 1 && !value.fusedFrom && !value.upgraded)) return false;
  if (!shard && value.shardDue !== undefined) return false;
  const hybrid = value.rarity === 'fused' && Array.isArray(value.fusedFrom);
  if (!optionalBoolean(value.mythic) || !optionalBoolean(value.temporary) ||
      ((value.mythic || (value.temporary && !shard && !glimmer) || value.resonance || value.refinement) && !hybrid) ||
      (value.mythic && value.temporary) ||
      (value.resonance !== undefined && !option(value.resonance, Object.keys(resonanceCatalog))) ||
      (value.refinement !== undefined && !option(value.refinement,['discount','power']))) return false;
  return rangeFields(value) && (value.recycledTurn === undefined || integer(value.recycledTurn)) && option(value.hero, [...heroes, 'neutral']) && between(value.cost, 0, 3) && (value.xCost === undefined || typeof value.xCost === 'boolean') && option(value.targeting, rules) &&
    option(value.rarity, ['starter', 'common', 'uncommon', 'rare', 'fused']) &&
    option(value.type, ['attack', 'skill', 'construct', 'power', 'status', 'curse']) && typeof value.upgraded === 'boolean' &&
    list(value.sigils, id => option(id, sigilIds)) && value.sigils.length <= (value.mythic ? 3 : 2) &&
    list(value.effects, step => record(step) && rangeFields(step) && string(step.kind) && kinds.has(step.kind) && integer(step.amount) && (step.perEnergy === undefined || typeof step.perEnergy === 'boolean') &&
      (step.resonanceBase === undefined || integer(step.resonanceBase)) && (step.kind !== 'SUMMON' || option(step.construct, constructKinds)) &&
      (step.shape === undefined || option(step.shape, ['row', 'cross'])) &&
      (step.targeting === undefined || option(step.targeting, rules)) && (step.tile === undefined || option(step.tile, tiles))) &&
    (value.fusedFrom === undefined || (list(value.fusedFrom, string) && value.fusedFrom.length === 2)) &&
    (value.endTurnPenalty === undefined || (record(value.endTurnPenalty) &&
      [value.endTurnPenalty.hp, value.endTurnPenalty.energy].every(n => n === undefined || integer(n))));
}

const permanentCard = (value:unknown): value is Card => isSavedCard(value) && !value.temporary;

function unit(value: unknown): boolean {
  if (!record(value) || !string(value.id) || !string(value.templateId) || !localized(value.name) || !position(value.pos)) return false;
  const intent = value.intent;
  return option(value.kind, ['hero', 'enemy', 'construct']) &&
    (value.kind !== 'construct' || value.templateId === 'glimmer-turret' || option(value.templateId, constructKinds)) && integer(value.maxHp) && between(value.hp, 0, value.maxHp) &&
    integer(value.block) && (value.boss === undefined || typeof value.boss === 'boolean') &&
    (value.phase === undefined || between(value.phase, 1, 2)) &&
    (value.affix === undefined || option(value.affix, Object.keys(affixes))) &&
    (value.ownerId === undefined || string(value.ownerId)) &&
    (value.stoneOpenUntil === undefined || integer(value.stoneOpenUntil)) &&
    (value.lockedRow === undefined || between(value.lockedRow,0,2)) &&
    (value.circuitNode === undefined || position(value.circuitNode)) &&
    (value.interruptedTurn === undefined || integer(value.interruptedTurn)) &&
    (value.timeRift === undefined || position(value.timeRift)) &&
    (value.riftAnchor === undefined || position(value.riftAnchor)) &&
    [value.chronoBrokenTurn,value.riftBudgetTurn,value.riftWounds,value.riftClaimTurn].every(v=>v===undefined || integer(v)) &&
    (value.seals === undefined || (list(value.seals,position) && value.seals.length===2)) &&
    (value.polarity === undefined || option(value.polarity,['FIRE','FROST'])) &&
    (value.charge === undefined || integer(value.charge)) &&
    (value.strength === undefined || integer(value.strength)) &&
    (value.status === undefined || (record(value.status) && Object.values(value.status).every(integer))) &&
    (intent === undefined || (record(intent) && option(intent.kind, intentKinds) &&
      (intent.tile === undefined || option(intent.tile, tiles)) && localized(intent.name) && integer(intent.amount) &&
      integer(intent.range) && option(intent.direction, ['left', 'right', 'up', 'down'])));
}

function validBelt(belt:unknown, relics:unknown):boolean {
  if (belt === undefined) return true;
  return Array.isArray(relics) && list(belt,isCharmId) && belt.length <= beltCapacity(relics.filter(string));
}

function savedEvent(value:unknown):boolean {
  if(!record(value) || !string(value.kind) || (value.from!==undefined && !position(value.from)) ||
    (value.to!==undefined && !position(value.to))) return false;
  if(value.kind==='charm' || value.kind==='discard-charm') return isCharmId(value.detail);
  if(value.kind!=='afterimage') return true;
  if(value.detail==='place') return position(value.to);
  if(value.detail==='replace') return position(value.from);
  if(!position(value.from) || !position(value.to)) return false;
  if(value.detail==='rewind') return string(value.unitId);
  if(value.detail==='strike') return string(value.targetId) && integer(value.amount) && optionalBoolean(value.backstab);
  return value.detail==='miss' && option(value.reason,['range','blocked','no-target']);
}

function combatShape(value:unknown):value is Record<string,unknown> {
  if (!record(value) || !list(value.units, unit) || value.units.filter(u => record(u) && u.kind === 'hero').length !== 1) return false;
  return (value.custom===undefined || validCustomRules(value.custom)) &&
    validBelt(value.belt,value.relics) && (value.charmEcho===undefined || value.charmEcho===true) &&
    (value.collisionMultiplier === undefined || between(value.collisionMultiplier, 1, 2)) && (value.lastSigil === undefined || option(value.lastSigil, sigilIds)) && list(value.tiles, t => option(t, tiles)) && value.tiles.length === 15 && integer(value.turn) &&
    (value.afterimages === undefined || (list(value.afterimages,position) && value.afterimages.length<=2 &&
      new Set(value.afterimages.filter(record).map(p=>String(p.x)+','+String(p.y))).size===value.afterimages.length)) &&
    (value.hourglassTurn === undefined || between(value.hourglassTurn,1,value.turn)) &&
    value.playerAction === undefined && optionalBoolean(value.starRewardPending) &&
    (value.starPowerTurn === undefined || integer(value.starPowerTurn)) &&
    integer(value.energy) && integer(value.maxEnergy) && integer(value.rng) &&
    (value.freeSteps === undefined || integer(value.freeSteps)) && (value.maxFreeSteps === undefined || integer(value.maxFreeSteps)) &&
    (value.landingStrike === undefined || integer(value.landingStrike)) &&
    (value.crucibleMaterials === undefined || list(value.crucibleMaterials, c => permanentCard(c) && !c.fusedFrom)) &&
    option(value.outcome, ['active', 'victory', 'defeat']) && [value.hand, value.drawPile, value.discardPile].every(p => list(p, isSavedCard)) &&
    Array.isArray(value.hand) && value.hand.length<=(value.custom?.includes('deep-hand') ? 11 : 9) &&
    list(value.log, savedEvent) && list(value.relics, id => string(id) && relicCatalog.has(id)) &&
    record(value.relicCharges) && Object.values(value.relicCharges).every(n => n === -1 || integer(n));
}

function savedPosition(position:unknown,live:Record<string,unknown>):position is Record<string,unknown> {
  return record(position) && ['log','turnStart','turnResetUsed','approachUndo','__proto__','constructor','prototype'].every(key=>!Object.hasOwn(position,key)) &&
    JSON.stringify(position.custom)===JSON.stringify(live.custom) && position.turn===live.turn && position.outcome==='active' && combatShape({...position,log:[]});
}

function validApproach(frame:unknown,live:Record<string,unknown>):boolean {
  if(frame===undefined)return true;
  if(!record(frame) || Object.keys(frame).length!==5 || !savedPosition(frame.position,live) || !Array.isArray(live.log) ||
    live.outcome!=='active' || frame.endLogLength!==live.log.length || !between(frame.logLength,1,live.log.length-1) ||
    !integer(frame.index) || !string(frame.cardId) || !Array.isArray(frame.position.hand) || !Array.isArray(live.hand)) return false;
  const card:unknown=frame.position.hand[frame.index],liveCard:unknown=live.hand[frame.index];
  return record(card) && card.id===frame.cardId && record(liveCard) && liveCard.id===frame.cardId && live.log[frame.logLength]?.kind==='free-step' &&
    !live.log.slice(frame.logLength+1).some(e=>['play','turn','free-step','charm','discard-charm'].includes(e.kind));
}

export function hasSavedCombatShape(value:unknown):boolean {
  if (!combatShape(value) || !validApproach(value.approachUndo,value) || (value.turnResetUsed !== undefined && value.turnResetUsed !== true)) return false;
  const frame = value.turnStart;
  if (frame === undefined) return true;
  if (value.turnResetUsed || !record(frame) || Object.keys(frame).length !== 2 || !record(frame.position) ||
    !Array.isArray(value.log) || !between(frame.logLength,1,value.log.length)) return false;
  const opening = frame.position;
  if (!savedPosition(opening,value)) return false;
  for (let i = frame.logLength - 1; i >= 0; i--) {
    const event:unknown = value.log[i];
    if (!record(event) || event.kind === 'play' || event.kind === 'free-step' || event.kind === 'charm' || event.kind === 'discard-charm') return false;
    if (event.kind === 'turn') return event.amount === value.turn;
  }
  return false;
}

function reward(value: unknown): boolean {
  return record(value) && (value.charm===undefined || isCharmId(value.charm)) && integer(value.gold) && list(value.cards, permanentCard) && (value.relic === undefined || string(value.relic));
}

function shop(value: unknown): boolean {
  return record(value) && list(value.offers, offer => record(offer) && string(offer.id) && integer(offer.price) && typeof offer.sold === 'boolean' &&
    ((offer.kind === 'charm' && isCharmId(offer.charm)) || (offer.kind === 'card' && permanentCard(offer.card)) || (offer.kind === 'relic' && string(offer.relic)) ||
      (offer.kind === 'imprint' && option(offer.sigil, sigilIds)) || offer.kind === 'remove'));
}

function towerProgress(value:Record<string,unknown>,nodes:Record<string,unknown>[],visited:unknown[],act:number):boolean {
  const entries=visited.filter(string).filter(id=>/^t\d+-a/.test(id));
  const tower=value.tower;
  if(tower===undefined) return !entries.length && nodes.every(n=>!/^t\d+-a/.test(String(n.id)));
  if(!record(tower) || !integer(tower.cycle) || tower.cycle<1 || !integer(tower.rooms) || act>3 ||
      !validDefeated(tower.defeated) || !optionalBoolean(tower.retired) || (tower.retired===true)!==(value.phase==='victory')) return false;
  const prefix='t'+tower.cycle+'-a'+act+'r';
  if(!nodes.every(n=>n.id===prefix+n.row+'l'+n.lane)) return false;
  const previousRooms=((tower.cycle-1)*3+act-1)*12;
  const current=nodes.find(n=>n.id===value.nodeId);
  const row=current?.row;
  const thisAct=typeof row==='number'?row+1:0;
  return tower.rooms===entries.length && tower.rooms===previousRooms+thisAct && new Set(entries).size===entries.length &&
    (!current || entries.at(-1)===current.id);
}

function validDefeated(value:unknown):boolean {
  return value===undefined || (record(value) && integer(value.enemies) && between(value.bosses,0,value.enemies) &&
    (value.partial===undefined || value.partial===true));
}

export function isRunState(value: unknown): value is RunState {
  if (!record(value) || value.version !== 1 || !validDefeated(value.defeated) ||
      (value.journalId !== undefined && (!integer(value.journalId) || value.journalId < 1)) || !between(value.ascension, 0, 10) || !option(value.hero, heroes) || !between(value.act, 1, 4) ||
      !validBelt(value.belt,value.relics) || !integer(value.maxHp) || !between(value.hp, 0, value.maxHp) || !integer(value.gold) ||
      !optionalBoolean(value.mythicUsed) || !integer(value.seed) || !integer(value.rng) || !list(value.deck, permanentCard) || !value.deck.length ||
      !list(value.relics, id => string(id) && relicCatalog.has(id)) || !list(value.visited, string) || !list(value.map, node => record(node) &&
        string(node.id) && between(node.row, 0, 11) && between(node.lane, 0, 3) &&
        option(node.type, Object.keys(roomNames)) && list(node.next, string))) return false;
  if(value.custom!==undefined && (!validCustomRules(value.custom) || value.daily!==undefined || value.ascension!==0)) return false;
  if (value.keys !== undefined && (!list(value.keys, k => option(k, riftKeys)) || new Set(value.keys).size !== value.keys.length)) return false;
  if (value.act === 4 && (!Array.isArray(value.keys) || value.keys.length !== riftKeys.length)) return false;
  if (value.daily !== undefined) {
    const daily = value.daily;
    if (!record(daily) || typeof daily.date !== 'string' || !validDailyDate(daily.date) || value.ascension !== 0) return false;
    const expected = dailyChallenge(daily.date);
    const selected = daily.mutators;
    if (daily.seed !== expected.seed || value.seed !== expected.seed || !Array.isArray(selected) ||
        selected.length !== 2 || expected.mutators.some((id, index) => selected[index] !== id)) return false;
  }
  if ((value.combat !== undefined && (!record(value.combat) || JSON.stringify(value.custom)!==JSON.stringify(value.combat.custom) || !hasSavedCombatShape(value.combat))) ||
      (value.reward !== undefined && !reward(value.reward)) ||
      (value.shop !== undefined && !shop(value.shop))) return false;
  const nodes = value.map.filter(record);
  if (!towerProgress(value,nodes,value.visited,value.act)) return false;
  if (value.act === 4 && (nodes.length !== 1 || nodes[0].id !== 'a4r0l1' || nodes[0].type !== 'boss' ||
    nodes[0].row !== 0 || nodes[0].lane !== 1 || !Array.isArray(nodes[0].next) || nodes[0].next.length !== 0)) return false;
  const ids = new Set(nodes.map(node => node.id));
  if (!nodes.length || ids.size !== nodes.length || (value.nodeId !== null && !ids.has(value.nodeId)) ||
      nodes.some(node => !list(node.next, id => ids.has(id)))) return false;
  const node = nodes.find(n => n.id === value.nodeId);
  if (!['map', 'victory', 'defeat'].includes(String(value.phase)) && !node) return false;
  if (value.phase === 'combat' || value.phase === 'reward') {
    if (!node || !option(node.type, ['battle', 'elite', 'boss'])) return false;
  } else if (!['map', 'victory', 'defeat'].includes(String(value.phase)) && node?.type !== value.phase) return false;
  if (value.phase === 'combat') return value.combat !== undefined;
  if (value.phase === 'reward' || value.phase === 'treasure') return value.reward !== undefined;
  if (value.phase === 'shop') return value.shop !== undefined;
  if (value.phase === 'event') return events.some(event => event.id === value.eventId);
  if (value.phase === 'forge') return record(value.forgeUsed) &&
    typeof value.forgeUsed.fusion === 'boolean' && typeof value.forgeUsed.imprint === 'boolean';
  return option(value.phase, ['map', 'campfire', 'victory', 'defeat']);
}
