import type { CardRange, RangeSpec } from './types';

const ranges = new Map<string, RangeSpec>();
function assign(range: CardRange, ids: string, flags: Omit<RangeSpec, 'range'> = {}): void {
  for (const id of ids.split(/\s+/)) {
    if (ranges.has(id)) throw new Error('Duplicate card range for ' + id);
    ranges.set(id, { range, ...flags });
  }
}

// Blade, shield and polearm techniques use distinct engagement distances.
assign('MELEE','strike shove slam pommel shoulder breaker pinwheel anvil quarry bench-shear');
assign('REACH_2','riposte domino iron-lure faultline stagger iron-wheel exchange mirror-step');
assign('HERO_ROW','pull red-thread linebreaker stone-needle');
assign('HERO_ROW','iron-tide avalanche white-crest', { linePierce:true });
assign('AROUND_HERO','guard sweep brace study counter-form measured-breath shield-line stone-oath vigil');
assign('RANGED_2_4','dash backstep horizon', { lob:true });

// Elemental stitches can arc around screening pieces; directed threads and beams cannot.
assign('RANGED_2_4','ember-stitch rime-stitch moss-thread ribbon-spark ice-spindle cold-weld melt-knot overcast silver-braid crown-fire', { lob:true });
assign('RANGED_2_4','copper-stitch warp-tension');
assign('REACH_2','spool-tug shear-wind coal-veil shale-loom amber-brocade wick shuttle-reversal');
assign('HERO_ROW','red-skein coal-trace glass-tide', { linePierce:true });
assign('AROUND_HERO','silk-ward snow-hem loomstone spore-bloom reed-flute weavers-rest');
assign('RANGED_2_4','shuttle-hop leeward sleet-line voltaic-cross cloud-loom', { lob:true });
assign('GLOBAL','storm-shroud furnace-lace void-eye');

// Small mechanisms can be deployed by hand. Upgraded rigs are air-dropped.
assign('HERO_ROW','rivet-shot coil-driver plunger kinetic-flywheel');
assign('HERO_ROW','twin-piston railgun', { linePierce:true });
assign('REACH_2','hand-turret loose-core rail-nudge charge-key rime-lamp wound-coil prism-baffle trolley spring-clamp service-hatch socket-booster hot-swap redline field-refit');
assign('RANGED_2_4','hot-rivet retrieval-line');
assign('RANGED_2_4','armored-turret cold-circuit capacitor-bank crumple-zone blast-cart arc-foundry glacier-press', { lob:true });
assign('AROUND_HERO','bench-cover ground-plate chain-igniter blueprint-roll safety-cutoff rig-collapse');

// Rewinds use their printed reach from the hero to an unoccupied afterimage.
assign('MELEE','pendulum-edge bell-strike');
assign('REACH_2','split-second-cut rewind-guard mirrored-debt storm-dial wind-hour glass-sentinel dial-winder turnstile clockwork-wake orbit-lock receding-sun');
assign('RANGED_2_4','minute-needle refracted-needle');
assign('RANGED_2_4','needle-blink ember-epoch frost-hand verdigris-edge sunset-recall sundown-pulse midnight-return',{lob:true});
assign('HERO_ROW','reverse-thread rift-lance');
assign('HERO_ROW','sundial-cut cleft-hour',{linePierce:true});
assign('AROUND_HERO','inscribe-moment swift-parry sand-flurry second-hand dead-reckoning banked-second iron-hour occluded-minute century-guard hollow-noon');

// Neutral inscriptions, movement and afflictions retain their own targeting geometry.
assign('RANGED_2_4','ember-script rime-script spark-script venom-script flicker', { lob:true });
assign('REACH_2','waystone');
assign('AROUND_HERO','resonance scribe scorch icebind frailty debt');

export function registeredRange(id: string): RangeSpec {
  const spec = ranges.get(id);
  if (!spec) throw new Error('Missing card range for ' + id);
  return { ...spec };
}
