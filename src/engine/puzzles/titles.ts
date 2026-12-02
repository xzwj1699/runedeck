import type { Text } from '../types';

const title=(id:string,zh:string,en:string)=>({id,name:{zh,en} satisfies Text});

export const puzzleTitles = {
  p01:title('p01','第一道刻痕','First Etching'),
  p02:title('p02','墙边一击','Against the Wall'),
  p03:title('p03','盲侧','The Blind Side'),
  p04:title('p04','借盾为刃','The Shield’s Edge'),
  p05:title('p05','两色一线','Two Threads'),
  p06:title('p06','十字收网','Close the Cross'),
  p07:title('p07','送芯上门','Special Delivery'),
  p08:title('p08','接通断桥','Bridge the Circuit'),
  p09:title('p09','借道裂隙','Across the Chasm'),
  p10:title('p10','霜封墙角','Frost against Stone'),
  p11:title('p11','三针同刻','Three Needles'),
  p12:title('p12','霜甲断路','Unweave the Armor'),
  p13:title('p13','两岸回声','Echoes on Both Banks'),
  p14:title('p14','充能交叉点','Charged Crossroads'),
  p15:title('p15','离墙三尺','Draw Them In'),
  p16:title('p16','符阵后的刀锋','The Rune Behind the Shield'),
  p17:title('p17','三线爆破','Three-front Demolition'),
  p18:title('p18','一焰三灯','One Flame, Three Lanterns'),
  p19:title('p19','上下双钟','Twin Clock Towers'),
  p20:title('p20','子夜终盘','Checkmate at Midnight'),
};
