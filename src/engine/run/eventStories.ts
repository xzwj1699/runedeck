import type { SigilId } from '../cards/types';
import type { Text } from '../types';
import type { CharmId } from '../charms/catalog';

export interface EventOutcome {
  gold?: number;
  hp?: number;
  maxHp?: number;
  card?: string;
  relic?: boolean;
  fuse?: boolean;
  removeCurse?: boolean;
  imprint?: SigilId;
  charm?: CharmId;
}
interface Choice { label: Text; description: Text; outcome: EventOutcome }
export interface EventDef { id: string; name: Text; story: Text; choices: Choice[] }

const words = (zh: string, en: string): Text => ({ zh, en });
const leave: Choice = { label: words('继续赶路', 'Walk on'), description: words('保留当前资源。', 'Keep your resources.'), outcome: {} };
const choice = (zh: string, en: string, rules: string, english: string, outcome: EventOutcome): Choice =>
  ({ label: words(zh, en), description: words(rules, english), outcome });
function event(id: string, zh: string, en: string, story: string, tale: string, ...choices: Choice[]): EventDef {
  return { id, name: words(zh, en), story: words(story, tale), choices: [...choices, leave] };
}

export const events: EventDef[] = [
  event('ferryman', '雾中摆渡人', 'The Mist Ferryman', '船夫将一块刻着路标的石头放上秤盘。', 'A ferryman weighs a waystone against a handful of coins.',
    choice('买下路标', 'Buy the stone', '付 12 金，获得路标石。', 'Pay 12 gold for Waystone.', {gold:-12,card:'waystone'})),
  event('bell', '无舌之钟', 'The Tongueless Bell', '石钟没有钟舌。把手伸进去，却能听见心跳。', 'The stone bell has no tongue. A heartbeat sounds inside.',
    choice('以血鸣钟', 'Sound it with blood', '失去 6 生命，获得一件遗物。', 'Lose 6 HP for a relic.', {hp:-6,relic:true})),
  event('garden', '苔灯药圃', 'The Mosslit Garden', '药师用一盏苔灯照亮了两只药碗。', 'A moss lamp lights two medicine bowls.',
    choice('饮下清露', 'Drink the dew', '恢复 9 生命。', 'Recover 9 HP.', {hp:9}),
    choice('购买根须', 'Buy the roots', '付 18 金，生命上限与生命各增加 5。', 'Pay 18 gold for 5 max HP and 5 HP.', {gold:-18,maxHp:5,hp:5}),
    choice('封存药露','Bottle the dew','把治疗甘露收入腰带。','Stow a Healing Dew in your belt.',{charm:'healing-dew'})),
  event('mirrors', '镜匠的斗室', 'The Mirrorwright', '两面相对的镜子，把第一道剑光映回了你的掌中。', 'Facing mirrors send the first flash of steel back into your palm.',
    choice('接受刻印', 'Accept the imprint', '付 20 金，随机适用卡牌获得回响。', 'Pay 20 gold to imprint Echo on an eligible card.', {gold:-20,imprint:'ECHO'})),
  event('salt', '盐井', 'The Salt Well', '井壁的白霜凝成了一串亮银色的矿脉。', 'A silver seam glints through the salt crust.',
    choice('攀下井壁', 'Climb down', '失去 4 生命，获得 24 金。', 'Lose 4 HP for 24 gold.', {hp:-4,gold:24})),
  event('scribe', '失眠的抄经人', 'The Sleepless Scribe', '一卷未干的经文随呼吸起伏，像在等你的落款。', 'An unfinished scroll rises and falls with the scribe’s breath.',
    choice('代写末行', 'Finish the line', '获得抄录。', 'Gain Transcribe.', {card:'scribe'})),
  event('moth', '焚信蛾', 'The Letter Moth', '火蛾只吃不愿被念出的字。', 'The moth feeds only on words nobody dares read aloud.',
    choice('喂以诅咒', 'Feed it a curse', '移除一张诅咒牌。', 'Remove a curse.', {removeCurse:true}),
    choice('收下余烬', 'Keep the embers', '获得余烬符。', 'Gain Ember Script.', {card:'ember-script'}),
    choice('封住蛾焰','Bottle the flame','把烈焰瓶收入腰带。','Stow a Flame Flask in your belt.',{charm:'fire-flask'})),
  event('auction', '无人拍卖场', 'The Empty Auction', '木槌自己举起。拍品上连一粒灰也没有。', 'The gavel lifts itself above a spotless relic.',
    choice('举牌竞价', 'Raise a bid', '付 26 金，获得一件遗物。', 'Pay 26 gold for a relic.', {gold:-26,relic:true})),
  event('raven', '黑羽账房', 'The Raven’s Ledger', '乌鸦推来一张借据，爪边堆着整齐的金币。', 'A raven slides a contract across a neat stack of coins.',
    choice('签下血契', 'Sign the debt', '获得 48 金与诅咒血契。', 'Gain 48 gold and the Blood Debt curse.', {gold:48,card:'debt'})),
  event('loom', '断线织机', 'The Broken Loom', '织机还在来回穿梭，每次都勾走两根颜色不同的丝。', 'Each pass of the shuttle catches two different threads.',
    choice('递上两牌', 'Offer two cards', '失去 3 生命，随机融合两张合法素材。', 'Lose 3 HP to fuse two random eligible cards.', {hp:-3,fuse:true})),
  event('geyser', '蒸汽眼', 'The Steam Vent', '白汽里传出凿铁声。一截矿锭露出地表。', 'A metal bar protrudes from a hissing seam.',
    choice('捞起矿锭', 'Take the ingot', '获得 35 金与灼伤。', 'Gain 35 gold and Scorch.', {gold:35,card:'scorch'})),
  event('sentry', '退役守卫', 'The Retired Sentinel', '老兵用木棍在灰地上划出一道听劲式。', 'An old guard traces a counter stance in the dust.',
    choice('跟随演练', 'Train together', '失去 3 生命，获得听劲式。', 'Lose 3 HP and learn Listening Stance.', {hp:-3,card:'counter-form'})),
  event('shoal', '白砂浅滩', 'The White Shoal', '砂下埋着凉得刺骨的符片，纹路一直伸入水中。', 'An icy tablet sends ripples through the white sand.',
    choice('拾起符片', 'Lift the tablet', '获得白霜符。', 'Gain Rime Script.', {card:'rime-script'}),
    choice('沿岸休息', 'Rest ashore', '恢复 6 生命。', 'Recover 6 HP.', {hp:6}),
    choice('取走霜瓶','Take the frost flask','把寒霜瓶收入腰带。','Stow a Frost Flask in your belt.',{charm:'frost-flask'})),
  event('spindle', '逆转纺锤', 'The Reverse Spindle', '细线卷回锤身时，你听见刚才的脚步声。', 'Each backward turn repeats your last footstep.',
    choice('缠住牌角', 'Bind a card', '付 8 金，为随机卡牌铭刻保留。', 'Pay 8 gold to imprint Retain.', {gold:-8,imprint:'RETAIN'})),
  event('crypt', '倒悬石棺', 'The Hanging Crypt', '沉重的棺盖下，刻有一道发光的遗物封印。', 'A relic seal glows beneath the hanging lid.',
    choice('解开封印', 'Break the seal', '获得一件遗物与诅咒虚弱符。', 'Gain a relic and Rune of Frailty.', {relic:true,card:'frailty'})),
  event('market', '折扇货摊', 'The Fan Seller', '摊主一抖手，折扇便割开了铜钱的方孔。', 'A paper fan cuts the square center from a coin.',
    choice('买下扇骨', 'Buy the ribs', '付 15 金，为随机卡牌铭刻穿甲。', 'Pay 15 gold to imprint Pierce.', {gold:-15,imprint:'PIERCE'})),
  event('moon', '井底月', 'Moon in the Well', '月亮照不进这座井，可水中有两轮满月。', 'No moonlight reaches the well. Two moons shine in the water.',
    choice('捧水而饮', 'Drink moonwater', '失去 2 生命上限，恢复 18 生命。', 'Lose 2 max HP and recover 18 HP.', {maxHp:-2,hp:18})),
  event('coils', '雨中的铜线', 'Copper in the Rain', '雨点落在线圈上，激起一串青色火星。', 'Rain scatters blue sparks along a copper coil.',
    choice('缠成符圈', 'Wind a rune', '获得鸣雷符。', 'Gain Spark Script.', {card:'spark-script'}),
    choice('出售铜丝', 'Sell the wire', '获得 14 金。', 'Gain 14 gold.', {gold:14})),
  event('quarry', '沉默采石场', 'The Silent Quarry', '采石人递给你最后一柄锤，退后了一步。', 'The stonecutter hands over the final hammer.',
    choice('挥锤开山', 'Split the stone', '失去 7 生命，获得采石槌。', 'Lose 7 HP and gain Quarry Hammer.', {hp:-7,card:'quarry'})),
  event('bridge', '独木星桥', 'The Star Bridge', '木桥只在闭眼时发光。桥头人愿意替你引路。', 'The bridge shines only behind closed eyes.',
    choice('雇请引路人', 'Hire a guide', '付 11 金，为随机卡牌铭刻迅捷。', 'Pay 11 gold to imprint Swift.', {gold:-11,imprint:'SWIFT'})),
  event('orchard', '琉璃果园', 'The Glass Orchard', '树上结着透明的果实，果核形似心脏。', 'A heart-shaped seed hangs inside each glass fruit.',
    choice('咬破果肉', 'Bite the fruit', '生命上限与生命各增加 3。', 'Gain 3 max HP and 3 HP.', {maxHp:3,hp:3})),
  event('crane', '纸鹤归巢', 'The Paper Crane', '风把纸鹤送回掌中，翅膀上写着消失的步法。', 'A crane lands in your hand, a lost footwork pattern on its wings.',
    choice('拆开纸翼', 'Unfold the wings', '获得战术闪步。', 'Gain Tactical Blink.', {card:'flicker'})),
  event('eclipse', '蚀日残碑', 'The Eclipse Stele', '碑上的缺口与你影子里的伤痕刚好吻合。', 'A missing piece of stone fits the scar in your shadow.',
    choice('献上影子', 'Offer your shadow', '失去 5 生命，为随机卡牌铭刻汲血。', 'Lose 5 HP to imprint Leech.', {hp:-5,imprint:'LEECH'})),
  event('archive', '交错书架', 'The Crossing Shelves', '两列书架相互穿过，书页合成了新的篇章。', 'Two shelves pass through each other, binding their pages together.',
    choice('借用装订器', 'Borrow the press', '付 12 金，随机融合两张合法素材。', 'Pay 12 gold to fuse two random eligible cards.', {gold:-12,fuse:true})),
  event('tea', '晚星茶炉', 'The Evening Kettle', '晚星映在茶汤里，摊主只收一枚旧钱。', 'The evening star shimmers in a kettle of tea.',
    choice('斟满一盏', 'Fill your cup', '付 1 金，恢复 12 生命。', 'Pay 1 gold to recover 12 HP.', {gold:-1,hp:12})),
  event('viper', '青蛇蜕', 'The Jade Shedding', '翠色蛇蜕盘成一个圆，正中是一滴毒露。', 'A drop of venom rests inside a ring of shed jade scales.',
    choice('以符取露', 'Bottle the venom', '获得青蚀符与 6 金。', 'Gain Venom Script and 6 gold.', {card:'venom-script',gold:6})),
];
