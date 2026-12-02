import type { RunState } from '../engine/run/runState';
import { bindBuildReport } from './buildCard';
import { editForgeOption,forgeControl } from './forgeControls';
import type { Lang } from './i18n';
import { bindMapRoutes } from './mapRoutes';
import { mapView,runBar } from './mapView';
import { bindRelicStrip } from './relicStrip';
import { roomAction } from './roomActions';
import { bindServicePreviews } from './servicePreviews';
import { roomView } from './shopEventView';

export function createRoomFeature(root:HTMLElement,run:()=>RunState|undefined,lang:()=>Lang) {
  bindBuildReport(root);bindMapRoutes(root);bindRelicStrip(root);
  const sync=bindServicePreviews(root,run,lang);
  return {roomView,runBar,mapView,sync,roomAction,forgeControl,editForgeOption};
}
