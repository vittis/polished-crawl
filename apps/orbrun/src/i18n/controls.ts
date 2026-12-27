import { actionName, floorObject, getTranslationRevision, isZh, t } from './index'
import { quiverVerbs, visibleItemName } from './game-display'
import { shellText } from './shell'

// Short captions for phone-sized controls. The binding and its raw label remain untouched.
const captions: Record<string, string> = {
  'travel to item': '前往物品处', 'delete item': '移出清单', sort: '排序', 'innate abilities': '固有能力',
  'list spells': '法术列表', 'skill target': '技能目标', 'open / close doors': '开门 / 关门',
  'character dump text': '角色档案原文', copy: '复制', download: '下载', copied: '已复制',
  'select the text to copy it manually.': '请选中文字手动复制。', 'choose a door': '选择门',
  'select target': '选择目标', 'cancel targeting': '取消瞄准', 'cycle targets': '切换目标',
  'previous target': '上个目标', 'last target': '上次目标', 'target self': '瞄准自己',
  'clear search': '清空搜索', 'clear selection': '取消选择', 'invert selection': '反选',
  'search history': '搜索历史', 'shopping list': '购物清单', 'item description': '物品说明',
  'view inventory': '查看背包', 'view spells': '查看法术', 'show description': '显示说明',
  'hide description': '隐藏说明', 'toggle training': '切换训练', 'set target level': '设定目标等级',
  wait: '等待', rest: '休息', explore: '探索', autoexplore: '自动探索', fight: '战斗', autofight: '自动战斗', 'auto-fight': '自动战斗',
  fire: '发射', 'confirm target': '确认目标', cast: '施法', throw: '投掷', hit: '击打', reach: '远击', attack: '攻击',
  drink: '喝下', quaff: '饮用', wield: '持握', unwield: '放下武器', wear: '穿上', read: '阅读', evoke: '发动',
  equip: '装备', equipment: '装备', unequip: '卸下', drop: '丢下', pickup: '拾取', 'pick up': '拾取', 'pick up items': '拾取物品', inscribe: '题记', adjust: '调整按键',
  'in view': '视野内', 'level map': '本层地图', map: '地图', descend: '下楼', ascend: '上楼', enter: '进入', entrance: '入口', deepest: '最深层',
  'view destination': '查看目的地', 'go up': '上楼', 'go down': '下楼', open: '打开', close: '关闭', imbibe: '饮用',
  'leave dungeon': '离开地牢', 'open door': '开门', 'close door': '关门', altar: '祭坛', interact: '互动', nothing: '无操作',
  examine: '查看', describe: '描述', 'examine item': '查看物品', 'examine items': '查看物品', 'view item': '查看物品',
  skills: '技能', character: '角色', system: '系统', menu: '菜单', commands: '指令', 'actions tab': '动作页签', action: '操作',
  actions: '动作', log: '消息记录', keyboard: '键盘', gamepad: '手柄', 'find…': '查找…',
  escape: '退出', exit: '退出', cancel: '取消', skip: '跳过', confirm: '确认', continue: '继续', '--more--': '继续',
  more: '更多', done: '完成', submit: '提交', type: '输入', write: '输入', scroll: '滚动', space: '空格', backspace: '退格', shift: '大小写', 'new line': '换行',
  'enter / esc': '回车确认 / Esc 取消',
  previous: '上一项', next: '下一项', first: '首项', last: '末项', 'page up': '上翻页', 'page down': '下翻页',
  'next section': '下一组', 'previous section': '上一组', select: '选择', 'select all': '全选', 'toggle selected': '切换选中',
  toggle: '切换', list: '列表', help: '帮助', search: '搜索', 'search items': '查找物品', clear: '清除', delete: '删除', move: '移动', step: '移动', cursor: '准星',
  'fire / quiver': '发射 / 预备',
  'move cvrs0r': '移动光标', 'move cursor': '移动光标',
  up: '向上', down: '向下', north: '北', south: '南', west: '西', east: '东',
  northwest: '西北', northeast: '东北', southwest: '西南', southeast: '东南',
  'travel here': '前往此处', 'travel to…': '前往…', 'find up': '找上楼梯', 'find down': '找下楼梯', 'find you': '定位自己',
  annotate: '标注', shops: '商店',
  exclude: '设为禁区', unexclude: '取消禁区', 'zoom in': '放大', 'zoom out': '缩小',
  'next item': '下一物品', 'previous item': '上一物品', 'next target': '下一目标',
  'previous monster': '上一怪物', 'next monster': '下一怪物', 'next quiver': '下一预备动作', 'previous quiver': '上一预备动作',
  'mark item for purchase': '标记购买', 'put item on shopping list': '加入购物清单', 'list marked': '列出已标记', 'mark listed': '标记清单物品',
  'mark item': '标记物品', 'unmark item': '取消标记', 'mark / unmark': '标记 / 取消', 'add to list': '加入清单', 'unlist item': '移出清单',
  'examine mode': '查看模式', 'buy mode': '购买模式',
  buy: '购买', 'sort (type)': '按类别排序', 'sort (price)': '按价格排序', 'sort (name)': '按名称排序', 'sort (default)': '默认排序',
  'set target': '设定目标', 'set a skill target': '设定技能目标', 'set skill target': '设定技能目标',
  'target mode': '目标模式', 'clear targets': '清除目标', 'cycle view': '切换视图', 'toggle description': '切换说明',
  'spell failure': '施法失败率',
  'buy marked': '购买已标记', 'buy listed': '购买清单物品', 'buy marked items': '购买已标记物品', 'buy shopping list': '购买清单物品',
  'clear all targets': '清除全部目标', 'clear selected target': '清除所选目标', 'skill descriptions': '技能说明',
  'return to skill selection': '返回技能选择', auto: '自动', manual: '手动', mode: '模式', all: '全部', useful: '有用',
  training: '训练', cost: '消耗', targets: '目标', progress: '进度', points: '点数', 'new level': '新等级',
  base: '基础', modified: '修正', memorise: '记忆', hide: '隐藏', show: '显示',
  random: '随机', recommended: '推荐', resume: '继续游戏', 'repeat previous command': '重复上一个指令', send: '发送',
  'character status': '角色状态', 'resistances / equipment': '抗性与装备', 'memorise spell': '记忆法术', 'spell list': '法术列表',
  religion: '信仰', mutations: '变异', 'shout / order allies': '大喊或指挥盟友', 'message history': '消息记录',
  'adjust inventory letters': '调整物品快捷键', 'known items / autopickup': '已知物品与自动拾取',
  'runes collected': '已收集的符文', 'show gold': '查看金币',
  'save and exit': '保存并退出', 'game menu': '游戏菜单', 'polished crawl menu': '游戏菜单', chat: '聊天', 'stop watching': '停止观战', 'leave game': '离开游戏',
  'force close': '强制关闭', 'keep previous session': '保留旧会话',
}

const QUIVER_LABEL = /^([^:]+):\s*(.+)$/
const QUIVER_ACTION = /^(Cast|Continue|Abil)$/
const CONTROL_SEPARATOR = /(<\/?(?:bg:)?[a-z]+>|\[[^\]\n]{1,12}\]|\|)/i
const AIM_LABEL = /^(Fire at|Attack|Examine|Hit|Reach|Aim at) (.+)$/i
const AIM_PREFIX: Record<string, string> = {
  'fire at': '射击', attack: '攻击', examine: '查看', hit: '击打', reach: '远击', 'aim at': '瞄准',
}
const CONTROL_CACHE_MAX = 512
const controlCache = new Map<string, string>()
let cachedRevision = -1

export function controlText(source: string): string {
  const revision = getTranslationRevision()
  if (cachedRevision !== revision) {
    controlCache.clear()
    cachedRevision = revision
  }
  if (!isZh()) return source
  const hit = controlCache.get(source)
  if (hit !== undefined) return hit
  const translated = translateControl(source)
  if (controlCache.size === CONTROL_CACHE_MAX) controlCache.clear()
  controlCache.set(source, translated)
  return translated
}

function translateControl(source: string): string {
  const caption = source.toLowerCase()
  if (Object.hasOwn(captions, caption)) return captions[caption]
  // Command names and menu categories are not all part of the game's prose
  // dictionary. Translate the complete printed action while preserving its key.
  const label = shellText(source)
  if (label !== source) return label
  const ready = QUIVER_LABEL.exec(source)
  if (ready && Object.hasOwn(quiverVerbs, ready[1])) {
    const verb = ready[1] as keyof typeof quiverVerbs
    const name = QUIVER_ACTION.test(verb) ? actionName(ready[2]) : visibleItemName(ready[2])
    return `${quiverVerbs[verb]}：${name}`
  }
  // Work on words only; both WebTiles colours and the original key glyphs stay in place.
  return source.split(CONTROL_SEPARATOR).map((run, i) => {
    if (i % 2 || !run.trim()) return run
    const word = run.trim()
    const key = word.toLowerCase()
    let shown = Object.hasOwn(captions, key) ? captions[key] : shellText(word)
    if (shown === word) {
      const aim = AIM_LABEL.exec(word)
      if (aim) {
        const prefix = AIM_PREFIX[aim[1].toLowerCase()]
        const target = aim[2] === 'here' ? '此处' : localizedCaption(aim[2])
        shown = `${prefix}：${target}`
      } else {
        const direct = localizedCaption(word)
        shown = direct !== word ? direct : floorObject(word)
      }
    }
    return run.replace(word, () => shown)
  }).join('')
}

function localizedCaption(text: string): string {
  const exact = actionName(text)
  return exact !== text ? exact : t(text)
}
