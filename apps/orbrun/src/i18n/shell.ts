import { isZh } from './index'

const copy = new Map(Object.entries({
  'Character panel preview': '角色面板预览', 'Message log preview': '消息记录预览',
  'Preview spell bar': '预览法术栏', 'Portrait preview': '竖屏预览', 'Sample character': '角色示例',
  'Hold and drag a panel onto another to swap their positions. With a keyboard, press Enter on each panel.': '按住一个面板并将其拖到另一个面板上即可交换位置。使用键盘时，请在每个面板上按 Enter。',
  'Spell bar preview': '法术栏预览', 'Panel area width': '面板区域宽度',
  Stacked: '堆叠', Columns: '左右排列', Rows: '上下排列', 'Two-panel column': '双面板列',
  'Full-width row': '整行面板', 'Panel layout': '面板布局', 'Text size': '文字大小',
  'Panel width': '面板宽度', 'Panel height': '面板高度',
  'Width is a share of its column. Height is in text rows.': '宽度按所在列的比例计算。高度以文本行数计。',
  'Percentage of the message log’s column': '占消息记录栏的百分比',
  'Panel settings': '面板设置', 'Character panel': '角色面板', 'Compact character panel': '紧凑角色面板',
  'Message log': '消息记录', 'Top row': '顶部', 'Bottom row': '底部', row: '行', rows: '行',
  'Keyboard letter shortcuts': '键盘字母快捷键', Show: '显示', Hide: '隐藏',
  'Show item letters and keyboard shortcuts in menus. Auto hides them on touch devices.': '在菜单中显示物品字母和键盘快捷键。自动模式会在触屏设备上隐藏它们。',
  'Menu footers': '菜单底部操作提示',
  'Show the controls at the bottom of menus. Auto hides them in touch layouts, where the action tiles provide the controls.': '显示菜单底部的操作提示。自动模式会在触屏布局中隐藏它们，改用触屏操作按钮。',
  'Adjusts particle counts by creature size. Large and giant creatures also produce larger particles that travel farther.': '按生物体型调整粒子数量。大型和巨型生物的粒子也会更大、飞得更远。',
  'Classic Crawl, with a 2.5D perspective and enhanced visual effects.': '经典《石头汤》，加入 2.5D 视角和增强视觉效果。',
  'Main menu': '主菜单', Server: '服务器', Username: '用户名', Password: '密码', Name: '名称',
  'Open system menu': '打开系统菜单', 'System menu': '系统菜单',
  'Tap for the menu': '轻触打开菜单', 'Tap for the level map': '轻触查看本层地图',
  'Enter fullscreen': '进入全屏', 'Fullscreen is unavailable. Tap to retry.': '无法进入全屏，轻触重试。',
  'back to the dungeon, where you left it': '回到地牢，继续游玩', 'do the last thing again': '再执行一次上个指令',
  "crawl's own menu: saving, options, the lot": '打开游戏原有的保存与选项菜单',
  'the manual, and what every key does': '查看游戏手册与按键说明', 'talk to whoever is watching': '与观战玩家聊天',
  'what each button does, and how to change it': '查看或修改手柄按键', 'Dungeon, controls and HUD options': '设置地牢画面、操作和游戏面板',
  'the game keeps; come back to it whenever': '保存进度，以后可以继续游玩', 'back to the list of games being played': '返回观战列表',
  'back to the front door': '返回首页', 'Review and manage · character, skills and spells': '查看和管理角色、技能及法术',
  'Settings, help and exit': '设置、帮助与退出',
  'what you are training, and how fast': '查看训练中的技能和训练速度', 'what is on you right now': '查看当前角色状态',
  'what you resist, and what you are wearing': '查看抗性与当前装备', 'learn a spell out of a book you carry': '学习携带的法术书中的法术',
  'the spells you know, and what they cost': '查看已学法术及其消耗', 'your god, and what they ask of you': '查看所信奉的神祇及其要求',
  'what the dungeon has made of you': '查看当前的变异', 'call out, or tell your allies what to do': '大喊或向盟友发出指令',
  'everything the game has told you': '回看游戏消息', 'move an item to a letter you will remember': '为物品更换字母快捷键',
  'what you have identified, and what to pick up': '查看已鉴定物品并调整自动拾取', 'the runes you are carrying out': '查看携带的符文',
  'what you have found, and what you have spent': '查看获得与花费的金币',
  'Inventory categories': '背包分类', Gear: '装备', Potions: '药水', Scrolls: '卷轴', Evocables: '可发动道具',
  Actions: '动作分类', Spells: '法术', Abilities: '能力', Quiver: '预备动作',
  '(Left/Right to switch category)': '（← / → 切换分类）',
  '(Left/Right/Tab to switch category)': '（← / → / Tab 切换分类）',
  'Log in': '登录', 'Log out': '退出登录', Register: '注册', 'Forgot password': '忘记密码', Accounts: '账号',
  'About & credits': '关于与致谢', 'What’s new': '更新内容', Play: '开始游戏', Watch: '观战',
  'Play Offline': '离线游玩', 'Back to online play': '返回联机模式', Settings: '设置', Quit: '退出',
  'Export Stable save': '导出稳定版存档',
  'Export Trunk save': '导出开发版存档',
  'Import save file': '导入存档文件',
  'Download your Stable offline save to continue on another device in Polished Crawl.': '导出稳定版离线存档，便于在另一台设备的 Polished Crawl 离线模式中继续游玩。',
  'Download your Trunk offline save to continue on another device in Polished Crawl.': '导出开发版离线存档，便于在另一台设备的 Polished Crawl 离线模式中继续游玩。',
  'Load an exported Polished Crawl offline save file (.orbrun-save.json) on this device.': '在本机导入导出的 Polished Crawl 离线存档文件（.orbrun-save.json）。',
  'No saved character was found for this game version.': '未找到此游戏版本的离线角色存档。',
  'Save is too large to export.': '存档过大，无法导出。',
  'Invalid save file.': '无效的存档文件。',
  'Unsupported save file format.': '不支持的存档文件格式。',
  'Save file contains an invalid path or entry.': '存档文件包含无效路径或条目。',
  'Save file contains invalid data.': '存档文件数据已损坏。',
  'Save file is too large to import.': '存档文件过大，无法导入。',
  'Save file does not contain a character save.': '存档文件中未包含角色存档。',
  'Replace the saved character for this game version?': '此游戏版本已有离线存档，确认覆盖吗？',
  'Could not export save.': '导出存档失败。',
  'Could not import save.': '导入存档失败。',
  'Could not access save database.': '无法访问本机存档。请关闭其他游戏标签页后重试。',
  'Timed out opening save database.': '打开本机存档超时，请重试。',
  'Timed out reading save database.': '读取本机存档超时，请重试。',
  'Timed out writing save database.': '写入本机存档超时，导入未完成。',
  'Could not write save database.': '写入存档数据库失败。',
  'This save is currently open in another tab.': '此存档正在另一个标签页中运行，请先退出后再导出或导入。',
  'Offline save transfer limit (24h)': '24 小时存档导入/导出额度',
  'Save export and import are limited to 3 times per 24 hours.': '离线存档导出与导入每 24 小时共限 3 次，已用完请稍后再试。',
  'Export blocked: the 24-hour save transfer limit has been reached.': '导出失败：已达到 24 小时存档传输次数上限，请等待额度恢复。',
  'Export unavailable: no saved character exists for this game version.': '无法导出：此游戏版本没有可导出的角色存档。',
  "Pinch zoom for character and Message History": "双指缩放角色面板和消息历史",
  "Use two fingers on the character panel or in Message History to change and save its text size.": "在角色面板或消息历史上用双指缩放，即可调整并保存文字大小。",
  "Scale the character text, bars and portrait. Set the width for touch layouts in the Panels tab of the touch layout editor.": "调整角色文字、状态条和肖像的大小。触控布局的宽度可在编辑器的面板选项卡中设置。",
  'Install as app': '安装为应用',
  'In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if offered, then tap Add.': '在 Safari 中轻点“共享”，再选“添加到主屏幕”。如有“作为网页 App 打开”选项，请开启后轻点“添加”。',
  'In your browser’s menu, look for Install app, Install and create shortcut, or Add to Home screen.': '打开浏览器菜单，选择“安装应用”“安装并创建快捷方式”或“添加到主屏幕”。',
  'Launch Polished Crawl from your home screen.': '请从主屏幕启动 Polished Crawl。',
  Install: '安装', 'Dismiss install prompt': '关闭安装提示',
  'Offline play': '离线游玩', 'More versions & modes': '更多版本与模式',
  'Log in to play.': '请登录后游玩。', 'Logging in…': '正在登录…',
  'Loading game versions…': '正在加载游戏版本…', 'No games offered by this server.': '此服务器未提供游戏。',
  'They are kept on this device.': '设置保存在此设备上。', 'Back to where you were.': '返回上一页。',
  'Back to the settings.': '返回设置。', 'Back to the front.': '返回首页。',
  Repeat: '再次输入', Email: '邮箱', 'a new account': '新账号', 'new': '新内容',
  'Install Stable': '安装稳定版', 'Install Trunk': '安装开发版', 'Update Stable': '更新稳定版', 'Update Trunk': '更新开发版',
  'Repair Stable': '修复稳定版', 'Repair Trunk': '修复开发版', 'Ready offline': '离线已就绪',
  'Installation needs repair': '需要修复安装', 'Checking availability…': '正在检查版本…',
  'Log in to play': '登录后游玩', 'Connecting…': '正在连接…', 'Reconnecting…': '正在重连…', Disconnected: '已断开连接',
  'Loading…': '正在加载…', 'Loading games…': '正在加载游戏…', 'no connection': '无网络连接', 'No connection': '无网络连接',
  'Preparing…': '正在准备…', Installed: '已安装', Stable: '稳定版', Trunk: '开发版',
  'Versions & modes': '版本与模式', 'Crash log': '崩溃日志', 'Morgue file': '角色记录',
  'Offline storage unavailable': '离线存储不可用', 'Offline storage is unavailable.': '离线存储不可用。',
  'Open this site in a browser with service workers, IndexedDB and Web Locks enabled.': '请在启用了 Service Worker、IndexedDB 和 Web Locks 的浏览器中打开本站点。',
  'Choose a server.': '选择一个服务器。', 'Passwords do not match.': '两次输入的密码不一致。',
  Latest: '最新', New: '新', Equipment: '装备',
  'Install Polished Crawl': '安装 Polished Crawl',
  'Repeat next command': '重复下一个指令',
  'List monsters, items and features in view': '列出视野内的怪物、物品与地形',
  'back to the Start menu': '返回主菜单',
  'Tap for innate abilities': '轻触查看天赋能力',
  'known items on the current floor': '查看本层已知物品',
  'search across explored levels': '在已探索楼层中搜索',
  'Find items': '查找物品', 'Recent searches': '最近搜索', 'Pick up items': '拾取物品',
  'Loading game data…': '正在加载游戏数据…', 'Waiting for the dungeon…': '正在等待进入地牢…',
  'Offline startup is taking longer than expected.': '离线启动耗时比平时更长。',
  'The offline engine did not finish starting. Try continuing again.': '离线引擎启动超时，请重新继续游戏。',
  'Starting the game on this device…': '正在此设备上启动游戏…',
  'Waiting for the game server…': '正在等待游戏服务器…',
  'Connecting to the game server…': '正在连接游戏服务器…',
  'Entering the dungeon…': '正在进入地牢…',
  'Waiting for the previous session to close…': '正在等待上一个会话关闭…',
  'Returning to Play…': '正在返回开始游戏…',
  'Keep previous session': '保留旧会话', 'Force close': '强制关闭',
  'Loading dungeon replay…': '正在加载地牢回放…',
  'Replay download timed out': '回放下载超时',
  'Replay could not load': '无法加载回放',
  'Volcano Temple': '火山神庙', 'Volcano Lake': '火山熔岩湖', 'Storm on the Shoals': '浅滩风暴',
  'Silk and Cinders': '蛛丝与余烬', 'Fire Under the Ice': '冰下烈焰',
  'The Dead March in Orc': '兽人矿坑的亡者行军', 'Crossfire in the Snake Pit': '蛇窟交火',
  'Mirrors of the Tomb': '古墓之镜', 'Ignition in the Slime Pits': '史莱姆深坑之焰',
  'Dragons at the Zot Gate': '佐特之门前的巨龙', 'Unseen in the Bailey': '堡垒暗影',
  'Clockwork in the Salt': '盐漠发条', 'Firestorm on Cocytus': '科赛特斯火焰风暴',
  'Butterflies in Pandemonium': '万魔殿之蝶', 'The Ossuary Door': '藏骨堂之门',
  'Ice on the Sewer Walls': '下水道冰墙', 'Venom in the Elven Halls': '精灵大厅剧毒',
  'Crystal Spears in Dis': '狄斯城水晶长矛', 'Duel in Tartarus': '塔耳塔洛斯决斗',
  'Polar Vortex in Gehenna': '欣嫩谷极地漩涡', 'Plasma in the Wizlab': '巫师实验室等离子',
  'Bolts in the Depths': '深渊箭雨', 'Geryon’s Horn': '革律翁之角',
  'The Gauntlet Transporter': '试炼场传送器', 'Rock Fish Ambush': '岩鱼伏击',
  'Yaks in the Lair': '兽穴牦牛群', 'Wolves and Gastronok': '狼群与加斯特罗诺克',
  'Djinni descent': '火灵深入地牢', 'Djinni on Dungeon:3': '地牢第 3 层的火灵',
  'Octopode in the Vaults': '宝库中的八爪怪', 'Vaults skirmish': '宝库遭遇战',
  'Stand against Jeremiah': '迎战耶利米', 'Ghoul in the Swamp': '沼泽食尸鬼',
  'Blademaster in the Elven Halls': '精灵大厅剑圣', 'Tengu Air Elementalist': '天狗气元素使',
  'Xom’s Gunslinger: Lair to Necropolis': '佐姆枪手：从兽穴到亡灵之城',
  'New York, USA': '美国 纽约', 'New York': '纽约',
  'Arizona, USA': '美国 亚利桑那', Arizona: '亚利桑那',
  'Ohio, USA': '美国 俄亥俄', Ohio: '俄亥俄',
  'Oregon, USA': '美国 俄勒冈', Oregon: '俄勒冈',
  'São Paulo, Brazil': '巴西 圣保罗', 'São Paulo': '圣保罗',
  'Paris, France': '法国 巴黎', Paris: '巴黎',
  'Amsterdam, Netherlands': '荷兰 阿姆斯特丹', Amsterdam: '阿姆斯特丹',
  'Gyeonggi, Korea': '韩国 京畿道', Gyeonggi: '京畿道',
  'Sydney, Australia': '澳大利亚 悉尼', Sydney: '悉尼',
  'Frankfurt, Germany': '德国 法兰克福', Frankfurt: '法兰克福',
  'Tokyo, Japan': '日本 东京', Tokyo: '东京',
  'London, UK': '英国 伦敦', London: '伦敦',
  'Toronto, Canada': '加拿大 多伦多', Toronto: '多伦多',
  Singapore: '新加坡',
  'Left stick': '左摇杆', 'D-pad': '方向键', 'Right stick': '右摇杆',
  'Move one step in a compass direction': '朝八个方向移动一步',
  'Pan the level map; scroll documents': '平移楼层地图；滚动文档',
  'X opens actions as tabs (Spells, Abilities, Evocables, Quiver); LB / RB turn them. Select opens the level map, where LB / RB find stairs, Y travels to a branch, L3 offers Items on this level or Search items, and R3 opens the overview, where X travels to a branch, Y to an altar and LT to a shop; Y opens the pack; LB / RB turn its pages (Gear, Potions, Scrolls), and Y there swaps weapons. Start opens the Polished Crawl menu, with your character (and Shout) on one tab and the game options on the other; LB / RB or left / right switches its tabs. Commands already on gamepad buttons are omitted. Up / down chooses a command; Page Up / Down pages. A / Start selects, B backs out, Select closes the menu outright. Browsing sends no game commands.': 'X 打开动作分页（法术、能力、可发动道具、预备动作），LB / RB 切换分页。Select 打开楼层地图，在地图中 LB / RB 查找楼梯，Y 前往分支，L3 查看本层物品或搜索物品，R3 打开地牢总览（其中 X 前往分支，Y 前往祭坛，LT 前往商店）。Y 打开背包，LB / RB 切换分页（装备、药水、卷轴），按 Y 切换武器。Start 打开游戏菜单，一页为角色与呼喊，另一页为游戏选项，LB / RB 或左右键切换分页。已绑定到手柄按键的指令不重复列出。上下键选择指令，Page Up / Down 翻页，A / Start 确认，B 返回，Select 直接关闭菜单。浏览菜单不会发送游戏指令。',
  '(close)': '（关闭）', '(Esc: close)': '（Esc：关闭）', Scroll: '滚动', Write: '输入',
  'Check cancelled': '检测已取消',
  'Connection closed before the check finished': '检测完成前连接已断开',
  'Server did not answer within 5 seconds': '服务器在 5 秒内未响应',
  'The check failed. Please try again.': '检测失败，请重试。',
  'Enter a host or an address.': '请输入主机名或网址。',
  'A server is reached over http or https.': '服务器地址必须使用 http 或 https 协议。',
  'Use HTTPS for a listed public server.': '公共服务器列表中的服务器请使用 HTTPS。',
  'Choose a server from the public server list.': '请从公共服务器列表中选择一个服务器。',
  'not a URL the proxy carries': '代理不支持该网址',
  'it is not on this device': '此设备上没有该文件',
  'Down the stairs to your game.': '走下楼梯，继续你的游戏。',
  'Down the stairs to your game, still open on the server.': '走下楼梯，继续服务器上仍在运行的游戏。',
  'Edit the shared rc file for Stable and Trunk on this device.': '编辑此设备上稳定版与开发版共用的 RC 配置文件。',
  'This account is being held for administrator approval. Until approved, community features and some game modes may be restricted, and games will not be visible to other players.': '此账号正等待管理员审核。在获批之前，社区功能和部分游戏模式可能受限，你的游戏也不会对其他玩家可见。',
  'Connection lost. Your game is saved: Continue picks it up.': '连接已断开。你的游戏已保存：选择“继续”即可接着游玩。',
  'Offline access is unavailable. Try continuing again or reconnect to refresh the app.': '离线访问暂不可用。请重新尝试继续游戏，或联网后刷新应用。',
  'Kept on this device.': '保存在此设备上。',
  'Read the character dump here.': '在此阅读角色记录。',
  'Read the crash log here.': '在此阅读崩溃日志。',
  'Read the morgue file here.': '在此阅读角色记录。',
  'Back.': '返回。',
  'Opens in a new tab. Your game stays here.': '在新标签页中打开，当前游戏不会中断。',
  'Up and down scroll it; so does the right stick.': '按上下键或推右摇杆即可滚动阅读。',
  'Up and down scroll it.': '按上下键即可滚动阅读。',
  'Still reading it: a moment, then copy it.': '仍在读取中，请稍候再复制。',
  'Copied: paste it anywhere.': '已复制，可粘贴到任意位置。',
  'This browser would not copy it. Open it in a new tab, and copy it there.': '当前浏览器不允许复制。请在新标签页中打开后再复制。',
  'Nobody is playing right now.': '当前无人正在游玩。',
  'Back to the controls.': '返回操作设置。',
  'Back to Play.': '返回开始游戏。',
  'Log in to see them': '登录后查看', 'No games offered': '暂无可用游戏', 'Loading versions…': '正在加载版本…',
  '(best first)': '（按最高分）', '(newest first)': '（按最新）',
  'The best scores first: the high scores. Press for the newest first.': '按最高分排序。点击切换为按最新排序。',
  'The newest games first. Press for the best scores first: the high scores.': '按最新游戏排序。点击切换为按最高分排序。',
  'Reading…': '正在读取…', 'reading…': '正在读取…', 'saving…': '正在保存…', 'not read': '未读取',
  'no changes': '无更改', 'unsaved changes': '有未保存的更改',
  'Reading your rc file…': '正在读取你的 RC 配置文件…',
  'Shared with WebTiles for this account and version on this server. Other servers keep separate rc files.': '与此服务器上该账号及版本的 WebTiles 共享。其他服务器各自保存独立的 RC 配置文件。',
  'A to type, Y when done. Use the right stick to scroll.': '按 A 输入，按 Y 完成，使用右摇杆滚动。',
  'Tap the text to edit. Tap Save to keep your changes.': '轻触文本进行编辑，轻触“保存”以保留更改。',
  'Enter to edit, Esc when done, Ctrl+S to save.': '按 Enter 编辑，按 Esc 退出编辑，按 Ctrl+S 保存。',
  'Keep it on this device. It counts from the next game you start or continue.': '保存在此设备上。将从下次开始或继续的游戏起生效。',
  'Every option crawl reads, in its own guide. Opens in a new tab.': '查看 Crawl 支持的全部配置项指南（在新标签页中打开）。',
  'Shared by Stable and Trunk on this device': '此设备上稳定版与开发版共用',
  'Saved. It counts from the next game you start or continue.': '已保存。将从下次开始或继续的游戏起生效。',
  'This device could not save your rc file. Your draft is still here.': '此设备无法保存你的 RC 配置文件。你的草稿仍保留在此处。',
  'Your changes are not saved. Back again leaves without them; Save keeps them.': '更改尚未保存。再次返回将放弃更改；点击“保存”以保留更改。',
  'This browser would not close the window. Leave full screen with F11, or close it the way you opened it — on a Deck, the Steam button, then Exit.': '当前浏览器不允许关闭窗口。请按 F11 退出全屏，或按打开方式关闭窗口（在 Steam Deck 上按 Steam 键后选择退出）。',
  'You have been disconnected.': '你已断开连接。',
  'Unfortunately your game crashed.': '很遗憾，你的游戏崩溃了。',
  'Unfortunately your game terminated due to an error.': '很遗憾，你的游戏因错误而终止。',
  'You died': '你阵亡了', 'You won': '你胜利了', 'No character made': '未创建角色',
  'Could not start your offline game': '无法启动离线游戏',
  'Your game was quit': '已退出游戏', 'Your game was abandoned': '已放弃角色',
  'Your game was saved': '游戏已保存', 'Your game crashed': '你的游戏崩溃了',
  'Your game stopped with an error': '你的游戏因错误停止', 'Your game ended': '游戏已结束',
  'this device': '此设备',
  '(remove)': '（移除）', 'added on this device': '在此设备上添加',
  'Back to the servers.': '返回服务器列表。',
  'Its host, or the address of its page: crawl.example.org, or http://crawl.example.org:8080.': '输入主机名或页面地址，例如 crawl.example.org 或 http://crawl.example.org:8080。',
  'Its host, or the address of its page: crawl.example.org, or http://crawl.example.org:8080. Press X to type.': '输入主机名或页面地址，例如 crawl.example.org 或 http://crawl.example.org:8080。按 X 输入。',
  'to the server list': '添加到服务器列表',
  'Add it to the list, to log in or watch there.': '添加到服务器列表，以便在该服务器登录或观战。',
  'Connection lost. Reconnecting…': '连接已断开，正在重连…',
  'Back without logging in.': '不登录并返回。', 'Back to the login.': '返回登录页面。',
  'It is sent to the server once; only a login token is kept on this device.': '密码仅发送至服务器一次；本设备只保存登录令牌。',
  'It is sent to the server once; only a login token is kept on this device. Press X to type.': '密码仅发送至服务器一次；本设备只保存登录令牌。按 X 输入。',
  'A new account on this server.': '在此服务器上注册新账号。',
  'Choose a password. It is sent to the server once; only a login token is kept on this device.': '设置密码。密码仅发送至服务器一次；本设备只保存登录令牌。',
  'Choose a password. It is sent to the server once; only a login token is kept on this device. Press X to type.': '设置密码。密码仅发送至服务器一次；本设备只保存登录令牌。按 X 输入。',
  'Enter it again.': '请再次输入密码。', 'Enter it again. Press X to type.': '请再次输入密码。按 X 输入。',
  'Optional; the server uses it to reset a lost password.': '可选；服务器将用它来重置遗忘的密码。',
  'Optional; the server uses it to reset a lost password. Press X to type.': '可选；服务器将用它来重置遗忘的密码。按 X 输入。',
  'repeat password': '再次输入密码', 'email (optional)': '邮箱（可选）',
  Score: '分数', Char: '角色', XL: '等级', Place: '位置', 'How it ended': '结局', Turns: '回合', Version: '版本', Date: '日期',
  Player: '玩家', Watching: '观战', Game: '版本', God: '信仰', Turn: '回合', Time: '耗时', Idle: '挂机', Milestone: '里程碑',
  seed: '种子', sprint: '冲刺', tutorial: '教程', 'zot defence': '佐特防御',
  '(seed)': '（种子）', '(sprint)': '（冲刺）', '(tutorial)': '（教程）', '(zot defence)': '（佐特防御）',
  '(continue seed)': '（继续种子）', '(continue sprint)': '（继续冲刺）', '(continue tutorial)': '（继续教程）', '(continue zot defence)': '（继续佐特防御）',
  '(edit rc)': '（编辑配置）', 'Edit rc': '编辑配置', 'rc file': 'RC 配置文件', '(copy)': '（复制）',
  '(copied)': '（已复制）', '(try again)': '（重试）', '(revert)': '（恢复原值）', '(options guide)': '（配置指南）',
  'New line': '换行', ' · wizard mode': ' · 巫师模式', '[playing]': '[游玩中]', '[slot full]': '[槽位已满]',
  Back: '返回', Close: '关闭', Yes: '是', No: '否', Save: '保存', 'Back, without saving?': '不保存并返回？',
  Offline: '离线', Servers: '服务器', Versions: '游戏版本', Morgues: '角色记录', 'High scores': '最高分',
  Switch: '切换', Remove: '移除', Delete: '删除', 'Delete all?': '删除全部？', Add: '添加', Address: '地址',
  'Add an offline account': '添加本地档案', 'Add a server account': '添加服务器账号', 'Add a server': '添加服务器',
  'on this device': '在此设备上', 'in use': '正在使用', 'Open in a new tab': '在新标签页中打开',
  View: '画面', Combat: '战斗', Audio: '声音', Controls: '操作', Interface: '界面',
  'Dungeon tilt, zoom, animation and movement.': '地牢视角、缩放、动画与移动效果。',
  'Body impact, blood and material bursts.': '命中冲击、血迹与碎屑效果。',
  'Sound effects, volume and sound packs kept on this device.': '音效、音量与本机音效包。',
  'What the keys, the d-pad and the sticks do.': '键盘、方向键和摇杆的操作方式。',
  'What the HUD shows around the view, and how big it is.': '调整游戏界面显示的内容与大小。',
  On: '开', Off: '关', Auto: '自动', Default: '默认', Description: '说明', Status: '状态', Quote: '引文',
  'The Walking Grove': '行走的树丛', Tilt: '倾角', Zoom: '缩放',
  'What’s new (unread)': '更新内容（未读）', 'Switch or manage accounts': '切换或管理账号',
  'Open the server’s own account recovery page': '打开服务器的账号找回页面',
  'Choose scene': '选择场景', 'Choose scene or shuffle all': '选择场景或随机播放',
  'Dungeon replay': '地牢回放', 'Shuffle all': '随机播放', 'Retry replay': '重试播放',
  'Previous scene': '上一个场景', 'Next scene': '下一个场景',
  Overview: '概览', Powers: '神力', Wrath: '神怒', Extra: '其他',
  Title: '称号', Favour: '神恩', 'Granted powers': '赐予的神力', '(Cost)': '（消耗）',
  'Join religion': '信奉此神', 'Menu controls': '菜单操作', 'Reset to defaults': '恢复默认设置',
  'Spellbook': '法术书', 'More spells': '更多法术', 'Spell shortcuts': '法术快捷栏',
  wield: '持握', unwield: '放下武器', wear: '穿上', 'put on': '戴上', 'take off': '脱下', remove: '取下',
  drop: '丢下', quaff: '饮用', read: '阅读', evoke: '发动', quiver: '备弹', fire: '发射',
  inscribe: '题记', adjust: '调整物品快捷键', 'skill target': '设定技能目标', 'memorise this spell': '记忆此法术',
  'Camera & display': '视角与显示', 'Dungeon tilt': '地牢倾角', 'Dungeon zoom': '地牢缩放',
  'Corridor cutaways': '走廊矮墙', 'FPS counter': '帧率计数', 'World animation': '场景动画',
  'Line of sight fade': '视野渐变', 'Idle intensity': '待机动作幅度', 'Foliage sway': '植被摆动', 'Liquid motion': '液面波动',
  Movement: '移动', 'Dungeon movement': '地牢移动', 'Dungeon move duration': '移动动画时长', 'Dungeon move easing': '移动缓动',
  'Move hop height': '移动跳跃高度', 'Move squash': '移动拉伸幅度', 'Move sway': '移动摇摆幅度',
  'Player cues': '角色提示', 'MORE icon': '继续阅读图标', 'Level-up animation': '升级动画',
  'Melee motion': '近战动作', 'Lunge & recoil strength': '突进与后仰幅度', 'Melee motion time': '近战动作时长', 'Impact snap': '受击动作锐度',
  'Hit particles': '命中粒子', 'Hit particle amount': '命中粒子数量', 'Hit spray pattern': '命中喷溅形态', 'Hit spray reach': '命中喷溅范围',
  'Death particles': '死亡粒子', 'Death particle amount': '死亡粒子数量', 'Death spray pattern': '死亡喷溅形态', 'Death spray reach': '死亡喷溅范围',
  'Death debris lifetime': '死亡碎屑持续时间', Shared: '通用', 'Burst variation': '喷溅随机幅度',
  'Sound effects': '音效', 'Master volume': '主音量', 'Effects volume': '音效音量', 'Effect playback': '音效播放模式',
  Hints: '操作提示', 'Layout & scale': '布局与缩放', Layout: '布局', 'UI scale': '界面缩放', HUD: '游戏面板',
  'Adjust text in the combat log, descriptions and menus.': '调整战斗日志、详情窗口和菜单的文字大小。',
  'Standard (100%)': '标准（100%）', 'Medium text (108%)': '稍大（108%）', 'Large text (115%)': '大号（115%）',
  'Dungeon camera, health bars, lighting, animation and movement.': '设置地牢视角、生命条、光照、动画和移动效果。',
  '2.5D perspective': '2.5D 透视',
  'Off shows square tiles from directly above. On adds angled terrain and raised walls.': '关闭时从正上方观看方形图块；开启后使用倾斜视角，墙壁带有高度。',
  'With 2.5D perspective on, lower angles show taller walls and higher angles show more floor.': '开启 2.5D 透视时，倾角越小，墙壁看起来越高；倾角越大，看到的地面越多。',
  '100% fits a full field of view on phones and tablets. Zoom in for larger tiles.': '100% 可在手机和平板上显示完整视野；放大可让图块更大。',
  'Pinch to zoom': '双指缩放',
  'Use two fingers on the dungeon to change and save your zoom level.': '在地牢画面上用双指缩放，缩放比例会自动保存。',
  'Health bar style': '生命条样式', 'Health bars': '生命条', Alternate: '斜边样式',
  'Use the original WebTiles bars or beveled bars with brighter tips.': '选择 WebTiles 原版样式，或末端更明亮的斜边样式。',
  'Health bar position': '生命条位置', Top: '头顶', Bottom: '脚下',
  'Place bars at creatures’ feet or above their heads.': '将生命条显示在生物脚下或头顶。',
  'Dynamic lighting': '动态光照', Lighting: '光照',
  'Show colored light and sparks from torches, lava, spells and other sources. Can reduce performance on low-end devices.': '显示火把、熔岩、法术等产生的彩色光照和火花。低配置设备开启后可能会变慢。',
  'Light intensity': '光照强度', 'Light animation': '光照动画',
  'Recent offline startup log': '最近离线启动记录',
  'Mobile offline low-memory mode': '手机离线省内存模式',
  'Reduce canvas resolution, dynamic lighting, and idle animation during mobile offline play to lower memory use.': '手机离线游玩时降低画布分辨率并关闭动态光照和待机动画，以减少内存占用。关闭后恢复正常画质和光影。',
  'Adjust the brightness of glows and sparks. 100% is the default.': '调整光晕和火花的亮度。默认值为 100%。',
  'Turn off flicker and decorative sparks for steady glows.': '关闭闪烁和装饰性火花，只保留稳定的光晕。',
  'Controls ordinary death debris and splatter. Fire, lightning, and spirit effects keep their default appearance.': '调整普通死亡时的碎屑和飞溅效果。火焰、闪电和灵体特效不受影响。',
  'Death size scaling': '死亡粒子随体型变化',
  'Adjusts particle counts by creature size and extends spray reach for large and giant creatures. Off restores the original counts and reach.': '按生物体型调整粒子数量，并扩大大型和巨型生物的飞溅范围。关闭后恢复原始数量和范围。',
  'At 3 s ordinary death debris uses its original lifetime. At 6 s it lasts twice as long.': '设为 3 秒时，普通死亡碎屑按原时长显示；设为 6 秒时，显示时间翻倍。',
  'Input hints, touch movement, and gamepad controls.': '设置按键提示、触屏移动和手柄操作。',
  'Swipe to move': '滑动移动', 'Tap to move': '轻触移动', 'Touch controls': '触屏操作',
  'Swipe across the dungeon or open space around it to take one step in any of eight directions.': '在地牢画面或周围空白处滑动，朝八个方向之一走一步。',
  'Tap a dungeon tile to move or interact during play. Targeting and level map taps work either way.': '游玩时轻触地牢图块即可移动或互动。此设置不影响瞄准和楼层地图的触控。',
  'D-pad width': '方向键宽度', 'Action grid width': '快捷键区宽度', 'Button height': '按键高度',
  'Make the compass and action buttons taller. Short viewports limit their height to leave room for the dungeon.': '增高方向键和快捷键。屏幕较矮时会限制高度，为地牢画面留出空间。',
  'Hide in-game editor button': '隐藏游戏内布局编辑按钮',
  'Hide the editor shortcut during play. You can still open Edit touch layout here.': '游玩时隐藏布局编辑快捷按钮，仍可从此处打开「编辑触屏布局」。',
  'Phone portrait': '手机竖屏', 'Phone landscape': '手机横屏', 'Tablet portrait': '平板竖屏', 'Tablet landscape': '平板横屏', Desktop: '桌面',
  'Compact touch controls with stats below the dungeon and the minimap at the upper left.': '使用紧凑触屏操作，角色属性在地牢画面下方，小地图在左上角。',
  'Compact touch controls split across the sides, with stats and the minimap on the right.': '紧凑的触屏按键分列两侧，角色属性和小地图在右侧。',
  'A stacked touch layout with larger HUD text and more room for the minimap.': '触屏操作区上下排列，游戏面板文字更大，小地图空间也更充足。',
  'Split touch controls with larger HUD text and a wider sidebar for stats, monsters and chat.': '触屏按键分列两侧，游戏面板文字更大，属性、怪物和聊天的侧栏更宽。',
  'A keyboard and controller layout with the classic corner panels and no touch compass.': '键盘和手柄布局，使用经典的角落面板，不显示触屏方向键。',
  'Edit touch layout': '编辑触屏布局',
  'Edit spell layout': '编辑法术布局',
  'Spell layout': '法术布局', 'Close spell layout': '关闭法术布局',
  'Shortcut rows': '快捷栏行数', 'One row': '单行', 'Two rows': '双行',
  'Detach spell bar': '将法术栏设为浮动抽屉', 'Spell drawer': '法术抽屉',
  'Spell drawer direction': '法术抽屉展开方向',
  'Visible spells per column': '每列可见法术数', 'Visible spells per row': '每行可见法术数',
  'Hold drawer toggle to edit': '长按抽屉开关以编辑',
  'Hides the edit icon at the end of the drawer.': '隐藏抽屉末尾的编辑图标。',
  'Drag to move the spell drawer.': '拖动可移动法术抽屉。',
  'Hold or press Shift+Enter to edit the spell layout. Drag to move the spell drawer.': '长按或按 Shift+Enter 编辑法术布局。拖动可移动法术抽屉。',
  'Arrange spells': '排列法术', 'Spell order': '法术顺序', 'Reset order': '重置顺序',
  'Hold and drag to reorder, or select two spells to swap them.': '长按并拖动以排序，或依次选择两个法术来交换位置。',
  'Drag to reorder, or select two spells to swap them.': '拖动以排序，或依次选择两个法术来交换位置。',
  'Choose a spell to swap with': '选择要交换位置的法术',
  'Your character’s spells appear here once the spell bar has loaded.': '法术栏加载后，角色已记忆的法术会显示在这里。',
  'Spell tile size': '法术图块大小', 'Spell tile spacing': '法术图块间距', 'Show cast keys': '显示施法快捷键',
  'Spell library': '法术库', 'Reassign letters': '重新分配快捷键', 'Shopping list & gold': '购物清单与金币',
  'Add shortcut': '添加快捷按钮', 'Canvas shortcuts': '游戏画面快捷按钮', 'Force attack': '强制攻击',
  'Shortcuts': '快捷按钮', 'Drawer button size': '抽屉按钮大小', 'Drawer button spacing': '抽屉按钮间距',
  'Drawer': '快捷抽屉', 'Tiles': '编辑按键', 'Size': '调整尺寸',
  'Button background opacity': '按钮背景不透明度', 'Icon and text opacity': '图标和文字不透明度',
  'Hold or press Shift+Enter to change or remove the action.': '长按或按 Shift+Enter 更改或移除操作。',
  'Drag to move the shortcut drawer.': '拖动可移动快捷抽屉。',
  'Hold the shortcut to change or remove its action.': '长按快捷按钮可更改或移除其操作。',
  'Current action': '当前操作', 'Unmap shortcut': '移除快捷按钮', 'Close layout editor': '关闭布局编辑器',
  'Spell layout settings': '法术布局设置',
  'Arrange spell shortcuts and customize the floating spell drawer.': '排列法术快捷键并自定义浮动法术抽屉。',
  'Show all actions': '显示所有操作',
  'Low-health vignette intensity': '低生命值红边强度',
  'Strength of the red shading at the edges of the screen when your health is critical.': '生命值危急时屏幕边缘的红色阴影强度。',
  'Low-health vignette duration': '低生命值红边时长',
  'How long the low-health vignette takes to appear and fade away.': '低生命值红边淡入和淡出的时间。',
  'Pinch to resize text': '双指缩放文字',
  'Use two fingers to resize the character panel or the text in Message History.': '用双指调整角色面板或消息历史的文字大小。',
  'Set the space available to the directional pad. In portrait it shares that space with the action grid.': '设置方向键可用的空间。竖屏时，它与动作区共用可用空间。',
  'Set the space available to the action grid. Both groups use the same square button size.': '设置动作区可用的空间。方向键和动作区使用相同大小的方形按钮。',
  'Set the maximum size of square buttons. Auto uses up to 140% on tall portrait screens and 100% elsewhere. Buttons shrink to fit the available space.': '设置方形按钮的尺寸上限。自动模式在较高的竖屏上最高为 140%，其他情况下为 100%。空间不足时，按钮会等比例缩小。',
  'Shortcut drawer direction': '快捷抽屉方向', 'Down': '向下', 'Up': '向上',
  'Choose which direction the shortcuts appear from the toggle.': '选择快捷按钮从开关的哪个方向展开。',
  'Visible shortcut buttons': '可见快捷按钮数',
  'Set how many drawer buttons are visible before you need to scroll, including Add.': '设置抽屉中无需滚动即可看到的按钮数，包含「添加」。',
  'Tap character panel': '轻触角色面板',
  'Tap your character stats to open Innate Abilities.': '轻触角色属性可打开「天赋能力」。',
  'Tap message log': '轻触消息日志',
  'Tap the message log to open Message History.': '轻触消息日志可打开消息历史。',
  'Resize the character stats panel, including its bars and portrait.': '调整角色属性面板的大小，包括状态条和头像。',
  Filter: '筛选', 'Cycle mode': '切换模式', 'Cycle headers / select all': '切换标题 / 全选',
  'Invert selection': '反选', 'Go to level': '前往楼层', 'Add waypoint': '添加路标',
  'Toggle travel exclusion': '切换旅行禁区', 'Change exclusion radius': '更改禁区半径',
  'Clear all exclusions': '清除所有禁区', 'Go up stairs': '上楼梯', 'Go down stairs': '下楼梯',
  Autofire: '自动射击', 'Fire item': '发射物品', 'Prepare action': '准备动作',
  Travel: '旅行', 'Level map': '楼层地图', 'Level map commands': '楼层地图指令',
  'Targeting commands': '瞄准指令', 'Menu commands': '菜单指令', Commands: '指令', Sections: '分页',
  Character: '角色', System: '系统', Resume: '继续游戏', 'Game menu': '游戏菜单',
  'Repeat previous command': '重复上一个指令', Help: '帮助', Chat: '聊天',
  'Save and exit': '保存并退出', 'Leave game': '离开游戏', 'Stop watching': '停止观战',
  'Character status': '角色状态', 'Resistances / equipment': '抗性与装备',
  'Memorise spell': '记忆法术', 'Spell list': '法术列表', Religion: '信仰',
  Mutations: '变异', 'Shout / order allies': '呼喊 / 命令盟友', 'Message history': '消息历史',
  'Adjust inventory letters': '调整物品快捷键', 'Known items / autopickup': '已知物品与自动拾取',
  'Runes collected': '已收集的符文', 'Show gold': '查看金币',
  'Go to level / branch': '前往楼层 / 分支', 'Items on this level': '本层物品',
  Interact: '互动', Descend: '下楼', 'Find…': '查找…', 'Search items…': '搜索物品…',
  'Filter commands…': '筛选指令…', '[Esc] resume': '[Esc] 继续游戏',
  All: '全部', Action: '动作', Items: '物品', Magic: '魔法',
  Info: '信息', Navigate: '导航', Find: '查找', Levels: '楼层', Marks: '标记', Select: '选择', Cycle: '切换',
  'Dungeon overview': '地牢总览', 'Set waypoint': '设置路标', 'Clear level map': '清除楼层地图', 'Annotate level': '标注楼层',
  'Explore mode (wizard)': '探索模式（向导）', 'Rest / search': '休息 / 搜索', 'Wait a turn': '等待一回合',
  'Autofire (fire at nearest)': '自动射击最近的目标', 'Attack (primary) in a direction': '朝指定方向进行主武器攻击',
  'Repeat a command': '多次执行指令', 'Toggle autopickup': '切换自动拾取', 'Ignore invisible monster': '忽略隐形怪物',
  'Full view of visible monsters/items': '查看视野内的怪物和物品', 'Look around': '环顾四周',
  'Drop last picked up': '丢下刚拾起的物品', 'Inventory': '背包', 'Swap weapons': '切换武器',
  'Wear armour': '穿上护甲', 'Take off armour': '脱下护甲', 'Put on jewellery': '佩戴首饰', 'Remove jewellery': '取下首饰',
  'Quiver an item or action': '设置预备物品或动作', 'Next quiver action': '下一个预备动作',
  'Previous quiver action': '上一个预备动作', 'Swap to recent quiver action': '切换至最近使用的预备动作',
  'Inscribe item': '给物品添加题记', 'List armour': '列出护甲', 'List jewellery': '列出首饰',
  'Known items': '已知物品', 'Inspect the floor': '检查脚下', 'Search stashes': '搜索存放的物品',
  'Throw item': '投掷物品', 'Fire / throw an item': '发射 / 投掷物品', 'Cast spell': '施放法术',
  'Cast spell (force)': '强制施放法术', 'Use ability': '使用能力', 'Experience check': '查看经验',
  'Show terrain only': '仅显示地形', 'Read messages': '查看消息', 'Replay messages': '回放消息',
  'Make a note': '记一条笔记', 'Character dump': '角色记录', 'Save without prompt': '直接保存',
  'Quit (abandon character)': '退出并放弃角色', 'Macro menu': '宏菜单', 'Add macro': '添加宏',
  'Redraw screen': '重绘画面', 'Edit player tile': '编辑角色图块', 'Wizard mode': '向导模式',
  'Exit map': '退出地图', 'Travel to cursor': '前往光标位置', 'Find you': '定位角色',
  'Find up stairs': '查找上行楼梯', 'Find down stairs': '查找下行楼梯', 'Find up': '查找上行楼梯', 'Find down': '查找下行楼梯',
  'Find portal': '查找传送门', 'Find trap': '查找陷阱', 'Find altar': '查找祭坛', 'Find exclusion': '查找旅行禁区',
  'Find waypoint': '查找路标', 'Find stash': '查找物品存放点', 'Find stash (reverse)': '反向查找物品存放点',
  'Previous level': '上一层', 'Next level': '下一层', 'Autoexplore from here': '从此处自动探索',
  'Describe cell': '查看图块详情', 'Toggle title': '切换标题显示', 'Scroll map up': '向上滚动地图', 'Scroll map down': '向下滚动地图',
  'Clear map': '清除地图', 'Forget map': '忘记地图', 'Unforget map': '恢复地图记忆',
  'Select target': '选择目标', 'Select (stop at target)': '选择（在目标处停止）', 'Select (force)': '强制选择',
  'Select (force, stop at target)': '强制选择（在目标处停止）', 'Choose a different action': '选择其他动作',
  'Next target': '下一个目标', 'Previous target': '上一个目标', 'Next object': '下一个物体', 'Previous object': '上一个物体',
  'Full description': '详细说明', 'Toggle beam path': '切换射线路径显示', 'Cycle beam path': '轮换射线路径',
  'Pick up item here': '拾取此处的物品', 'Scroll to top': '滚动到顶部', 'Scroll to end': '滚动到底部',
  'Clear selection': '清除选择', 'Toggle selected': '切换选中状态',
  'Return to game': '返回游戏', 'Generate and view character dump': '生成并查看角色记录',
  'Edit macros': '编辑宏', 'Help and manual': '帮助与手册', 'Lookup info': '查询资料',
  'Polished Crawl settings': 'Polished Crawl 设置',
  'abandon character': '放弃角色',
  'Button positions': '按键位置', 'Search actions': '搜索动作', 'Available actions': '可用动作',
  'Hold action': '长按动作', 'Tap action': '点按动作', 'Selected tile actions': '所选按键的动作',
  'Layout preset': '布局预设', 'Preset name': '预设名称', 'Save preset': '保存预设',
  'Cancel naming preset': '取消命名预设', 'Save as preset…': '另存为预设…', 'Delete saved preset': '删除已保存的预设',
  Preset: '预设', 'Custom layout': '自定义布局', 'Built-in': '内置', 'My presets': '我的预设',
  Battlemage: '战法 · 双主键', Melee: '近战', Caster: '施法', Ranged: '远程', 'Tile arrangement': '按键排列',
  'Two large': '两个大键', 'Large left': '左侧大键', 'Large right': '右侧大键', 'All small': '全用小键',
  'On your layout': '当前布局', 'Quick actions': '快捷动作', 'Inventory menu': '背包菜单', Aiming: '瞄准',
  Selected: '已选', Swap: '交换', 'No matching actions.': '找不到匹配的动作。', 'No hold action': '无长按动作', None: '无',
  'Tap to assign. Drag to swap.': '轻触分配动作，拖动交换位置。', 'Dismiss tip': '关闭提示',
  'Restore defaults': '恢复默认', 'Save layout': '保存布局', 'Reset size': '重置尺寸',
  'Edit tiles': '编辑按键', 'Edit size': '调整尺寸', 'Touch layout editor': '触屏布局编辑器', 'Cancel changes': '取消更改',
  'Swap D-pad and actions': '交换方向键区与动作区',
  'Enter a preset name.': '请输入预设名称。', 'Presets could not be saved on this device.': '无法在此设备上保存预设。',
  'That name is already in use.': '该名称已被使用。', 'This layout already exists as a preset.': '此布局已保存为预设。',
  'This preset could not be deleted on this device.': '无法在此设备上删除该预设。',
  'Customize your touch buttons, presets and control sizes.': '自定义触屏按键、预设和按键大小。',
  'Forget which gamepad and touch controls you have used and teach them again: switches Hints to Adaptive.': '清除已使用的手柄和触屏操作记录，重新显示教学提示，并将提示模式切换为自适应。',
  'What every button on the pad does, on each layer.': '查看手柄在各层的按键功能。',
  'Action panel': '快捷操作栏', 'Character panel scale': '角色面板缩放', 'Character portrait': '角色立绘', 'Nearby monsters': '附近怪物',
  Minimap: '小地图', 'Minimap size': '小地图尺寸', 'Minimap alignment': '小地图对齐', 'Minimap outer outline': '小地图外框',
  'Minimap background opacity': '小地图背景不透明度', Messages: '消息', 'Message lines': '消息行数',
  Animated: '动画', Instant: '即时', Snappy: '先快后慢', Smooth: '平滑', Linear: '匀速',
  Single: '单路', Layered: '叠加', Adaptive: '自适应', 'Contextual only': '仅情境提示', Reset: '重置',
  'Lower walls in narrow corridors.': '降低狭窄走廊的墙壁高度。',
  'Lower angles show taller walls. Higher angles show more floor.': '倾角越小，所见墙壁越高；倾角越大，所见地面越多。',
  'Zoom in for larger tiles and a closer view of the dungeon.': '放大后，地牢图块会在屏幕上显示得更大。',
  'The size of the HUD, menus and messages.': '调整游戏面板、菜单和消息的大小。',
  'Show frames per second in the dungeon.': '显示地牢画面的实时帧率。',
  'Fade terrain as it enters or leaves sight.': '地形进入或离开视野时渐隐渐显。',
  'Line of sight fade time': '视野渐变时长',
  'Time for terrain to fade as it enters or leaves sight.': '地形进入或离开视野时的渐变时长。',
  'How much creatures breathe, sway, or hover while idle.': '调整生物待机时呼吸、摇晃和悬浮的幅度。',
  'How much trees and plants sway.': '调整树木和植物的摆动幅度。',
  'How strongly water, lava, and bogs ripple.': '调整水面、熔岩和沼泽的波动幅度。',
  'Animate travel with creature-specific hops, slithers and glides.': '根据生物种类播放跳跃、蜿蜒爬行或滑翔动画。',
  'Time per move. Shorter values make travel feel snappier.': '单次移动动画的时长。数值越小，移动越利落。',
  'Snappy starts fast. Smooth eases in and out. Linear keeps a constant speed.': '先快后慢：起步快；平滑：平缓起停；匀速：速度不变。',
  'Height of steps and hops. Flying creatures keep their hover.': '调整步伐和跳跃的高度，不影响飞行生物的悬浮。',
  'How much creatures squash and stretch as they move.': '调整生物移动时压缩与拉伸的幅度。',
  'How much creatures sway or lean as they move.': '调整生物移动时摇摆或倾斜的幅度。',
  'Show an exclamation mark above your character when the message log waits for confirmation.': '消息等待确认时，在角色头顶显示感叹号。',
  'Play an overhead celebration when your character gains an experience level.': '角色提升经验等级时，在头顶播放庆祝动画。',
  'How much the attacker lunges and the target flinches.': '调整攻击者的突进幅度和目标的受击后仰幅度。',
  'Time for the full lunge and recovery. Shorter feels faster.': '突进和复位所需的时长，数值越小动作越快。',
  'How sharply the target reacts. At 0% it eases in. At 100% it snaps into place and holds briefly.': '调整受击反应的突兀程度。0% 时平缓过渡，100% 时立即到位并短暂停留。',
  'How much blood, debris, or elemental spray a hit produces.': '调整命中产生的血迹、碎屑或元素飞溅量。',
  'How far particles travel from a hit.': '调整命中粒子的飞溅距离。',
  'How much debris and floor splatter a kill produces.': '调整击杀产生的碎屑和地面飞溅量。',
  'How far particles travel from a defeated creature.': '调整生物死亡时粒子的飞溅距离。',
  'At 3 s each death effect uses its original lifetime. At 6 s all death debris lasts twice as long.': '设为 3 秒时使用各效果的原始时长，设为 6 秒时碎屑保留时间加倍。',
  'How much particle count, size, speed, and spread vary. Above 100%, extreme bursts become more common.': '调整粒子数量、大小、速度与扩散范围的随机幅度。高于 100% 时，更容易出现夸张的喷溅。',
  'Replay tips': '重新显示操作提示', 'Tips reset': '操作提示已重置', 'Gamepad controls': '手柄操作',
  'Backspace resets the selected setting.': '按退格键重置所选设置。', 'Y resets the selected setting.': '按 Y 重置所选设置。',
  '[<] [>] change a setting  [Esc] back': '[<] [>] 调整设置  [Esc] 返回',
  'Forward sprays away from the attacker. All around is 360°.': '向前表示朝远离攻击者的方向喷溅，环绕则覆盖 360°。',
  'Pack details': '音效包详情', 'Download / refresh OSP': '下载或更新 OSP', 'Import OSP ZIP': '导入 OSP 压缩包',
  'Download CNC Open Sound Pack or import an OSP ZIP.': '请下载 CNC 开放音效包，或导入 OSP 压缩包。',
  'Loading sound pack…': '正在加载音效包……',
  'Click once to download roughly 45 MB from CNC. Double-click to cancel.': '单击从 CNC 下载约 45 MB 的音效包，双击取消。',
  'Checking sound pack…': '正在验证并读取音效包……',
  'Connecting to CNC for the OSP download…': '正在连接 CNC 音效包下载源……',
  'Cancel sound pack loading': '取消加载音效包', 'Stop the current download or import.': '停止正在进行的下载或导入。',
  'Sound loading cancelled. Download or import a pack to try again.': '已取消加载。请下载或导入音效包重试。',
  'Sound loading timed out; try again': '音效包加载超时，请重试。',
  'OSP download timed out. Try again or import the ZIP.': 'OSP 下载连续 30 秒没有收到数据。请重试或导入压缩包。',
  'Could not download OSP. Check your connection or import the ZIP.': '无法下载 OSP。请检查网络连接，或导入压缩包。',
  'OSP download was incomplete. Try again or import the ZIP.': 'OSP 下载不完整。请重试或导入压缩包。',
  'Cached sound pack is damaged; download or import it again': '缓存的音效包已损坏，请重新下载或导入。',
  'Sound pack removed from this device.': '已从此设备移除音效包。',
  'Enable sound effects first.': '请先启用音效。',
  'Load a sound pack first.': '请先加载音效包。',
  'Audio unavailable': '音效暂不可用。',
  'Test sound': '试听音效', 'Remove cached pack': '移除本地音效包', 'Go fullscreen': '进入全屏',
  'Download roughly 45 MB from CNC. Reads only the base init.txt and saves the pack on this device.': '从 CNC 下载约 45 MB。只读取基础 init.txt，并将音效包保存在本机。',
  'Choose a local sound pack with init.txt at the ZIP root. Replaces the selected pack.': '选择 ZIP 根目录包含 init.txt 的本地音效包。导入后会替换当前音效包。',
  'Play the selected pack’s hit sound. Enable sound effects first. With a controller, a tap or keyboard press may be needed to unlock audio.': '试听所选音效包的命中音效。请先启用音效；使用手柄时可能需要轻触屏幕或按键盘键来启用播放。',
  'Stop playback and remove the selected pack from this device.': '停止播放并从本机移除所选音效包。',
  'Hide the system bars. If using a controller, you may need to tap this row on the screen.': '隐藏系统栏。使用手柄时可能需要轻触此项。',
  'Fullscreen could not start. Tap Go fullscreen on the screen or press its letter on a keyboard to try again.': '无法进入全屏。请轻触「进入全屏」，或按对应字母键重试。',
  Forward: '向前', 'All around': '环绕', Medium: '中', Small: '小', Large: '大', Center: '居中', Left: '左侧', Right: '右侧',
  'Enable sounds for confirmed game messages. Download OSP or import a pack below. Audio pauses in background tabs.': '根据已确认的游戏消息播放音效。可在下方下载 OSP 或导入音效包；切换到后台标签页时暂停播放。',
  'Overall audio volume. Zero mutes playback.': '调整整体音量，设为零即静音。',
  'Sound effect volume, relative to master volume.': '相对于主音量的音效音量。',
  'Single replaces the previous effect; Layered allows up to eight simultaneous effects.': '单路模式会替换上一条音效；叠加模式最多同时播放八条音效。',
  'Gamepad prompts in the corner of the view for what is in front of you. Adaptive also teaches the controls until used, across all runs, on a gamepad or a touch screen. Contextual only skips the teaching. Off hides gameplay hints; menu and targeting controls remain.': '在画面角落显示当前情境的手柄操作。自适应模式还会教授未使用过的手柄和触屏操作，学习进度跨存档保留。仅情境提示会跳过教学。关闭后隐藏游玩提示，但保留菜单与瞄准操作。',
  'Choose a layout from the current input device, screen and viewport.': '根据当前输入设备、屏幕与窗口大小自动选择布局。',
  'Show the shortcut panel with the game menu, wands and other usable items.': '显示包含游戏菜单、魔杖及其他可用物品的快捷操作栏。',
  'Shrink the corner stats panel, including its bars and portrait.': '缩小角落的角色状态面板，包括状态条和立绘。',
  'Show your character sprite beside the stats in the corner.': '在角落的状态数据旁显示角色图像。',
  'Show nearby monsters. Select a group to choose which monster to inspect.': '显示附近怪物。选择一组怪物后，可以查看其中任意一只的详情。',
  'Show the explored level during play. Tap the minimap to open the full level map.': '游玩时显示当前楼层已探索区域。轻触小地图可打开完整楼层地图。',
  'Resize the overview. Every size shows the whole explored level.': '调整小地图大小。任何尺寸都显示整个已探索楼层。',
  'Align the minimap in desktop and touch landscape layouts. Touch portrait keeps it at the left edge.': '调整桌面和横屏触控布局中的小地图位置。竖屏触控时固定在左边缘。',
  'Draw a border around the minimap. The viewport frame always marks the visible dungeon.': '在小地图外绘制边框。视野框始终标出当前可见的地牢范围。',
  'Adjust the shading behind the minimap. Terrain and markers stay visible at every setting.': '调整小地图的底色不透明度，不影响地形和标记的显示。',
  'Choose the message log length. Auto uses 4 lines for phone layouts and the server setting (msg_webtiles_height) elsewhere. Short and touch layouts can fit fewer lines.': '调整消息记录行数。自动模式在手机上使用 4 行，其他设备采用服务器设置（msg_webtiles_height）。窗口较矮或使用触控布局时，实际可显示的行数可能更少。',
}))

export function audioStatusText(source: string): string {
  if (!isZh()) return source
  const progress = /^Downloading OSP… ([\d.]+(?: \/ [\d.]+)?) MB$/.exec(source)
  if (progress) return `正在下载 OSP……已下载 ${progress[1]} MB`
  const ready = /^(\d+) sound rules ready(?:; (\d+) invalid or missing rules skipped)?\.( Cache unavailable; this pack will need loading again next visit\.)?$/.exec(source)
  if (ready) return `已加载 ${ready[1]} 条音效规则${ready[2] ? `，已跳过 ${ready[2]} 条无效或缺失的规则` : ''}。${ready[3] ? '无法缓存音效包，下次访问时需要重新加载。' : ''}`
  const failed = /^OSP download failed \((\d+)\)$/.exec(source)
  if (failed) return `OSP 下载失败（HTTP ${failed[1]}）。请重试或导入压缩包。`
  return shellText(source)
}

const placeIn = (where: string) => (where === 'this device' ? '此设备上' : ` ${where} 上`)
const placeFrom = (where: string) => (where === 'this device' ? '此设备' : ` ${where} `)

export function shellText(source: string): string {
  if (!isZh()) return source
  const direct = copy.get(source)
  if (direct) return direct
  const shortcut = /^(Shortcut|Configure shortcut) (\d+)$/.exec(source)
  if (shortcut) return `${shortcut[1] === 'Shortcut' ? '' : '配置'}快捷按钮 ${shortcut[2]}`
  const progress = /^Downloading (\d+)%$/.exec(source)
  if (progress) return `正在下载 ${progress[1]}%`
  const count = /^(\d+) playing$/.exec(source)
  if (count) return `${count[1]} 人正在游玩`
  const sounds = /^(\d+) sounds$/.exec(source)
  if (sounds) return `${sounds[1]} 个音效`
  const preset = /^(Delete the saved preset|Deleted preset|Saved preset) “(.*)”[?.]$/.exec(source)
  if (preset) return preset[1] === 'Delete the saved preset' ? `要删除预设「${preset[2]}」吗？` : `${preset[1] === 'Deleted preset' ? '已删除' : '已保存'}预设「${preset[2]}」。`
  const position = /^(Top|Middle|Bottom) (left|middle left|middle right|right)$/.exec(source)
  if (position) return `${{ Top: '上排', Middle: '中排', Bottom: '下排' }[position[1]]}${{ left: '最左', 'middle left': '中左', 'middle right': '中右', right: '最右' }[position[2]]}`
  const resetGroup = /^Put every (view|combat|controls|interface|audio) setting back to its default\.$/.exec(source)
  if (resetGroup) return `将「${shellText(resetGroup[1])}」页的所有设置恢复为默认值。`
  const games = /^(\d+) games in progress$/.exec(source)
  if (games) return `${games[1]} 局游戏进行中`
  const rc = /^Edit rc for (.+)$/.exec(source)
  if (rc) return `编辑 ${rc[1]} 的 RC 配置`
  const lines = /^Auto \((\d+) lines?\)$/.exec(source)
  if (lines) return `自动（${lines[1]} 行）`
  const fixedLines = /^(\d+) lines?$/.exec(source)
  if (fixedLines) return `${fixedLines[1]} 行`
  const spread = /^(\d+)% around$/.exec(source)
  if (spread) return `环绕 ${spread[1]}%`
  const ms = /^(\d+) ms$/.exec(source)
  if (ms) return `${ms[1]} 毫秒`
  const seconds = /^(\d+(?:\.\d+)?) s$/.exec(source)
  if (seconds) return `${seconds[1]} 秒`
  const loadData = /^Loading game data… (\d+\/\d+)$/.exec(source)
  if (loadData) return `正在加载游戏数据… ${loadData[1]}`
  const loadErr = /^Could not load game data: (.*)$/.exec(source)
  if (loadErr) return `无法加载游戏数据：${loadErr[1]}`
  const forceClose = /^The server couldn’t close your previous (.+) session\. Force it to close\?$/.exec(source)
  if (forceClose) return `服务器未能关闭你之前的${forceClose[1] === 'game' ? '游戏' : ` ${forceClose[1]} `}会话。要强制关闭吗？`
  const stale = /^Your previous (.+) session is still open\. The server will try to close it in (\d+) seconds\.$/.exec(source)
  if (stale) return `你之前的${stale[1] === 'game' ? '游戏' : ` ${stale[1]} `}会话仍在运行。服务器将在 ${stale[2]} 秒后尝试关闭它。`
  const scene = /^Current scene: (.+)$/.exec(source)
  if (scene) return `当前场景：${shellText(scene[1])}`
  const deg = /^(-?\d+(?:\.\d+)?) degrees$/.exec(source)
  if (deg) return `${deg[1]} 度`
  const levelUp = /^Level up\. You are now level (\d+)\.$/.exec(source)
  if (levelUp) return `升级！你现在是第 ${levelUp[1]} 级。`
  const connecting = /^Connecting to (.+?)(…|\.)$/.exec(source)
  if (connecting) return `正在连接 ${connecting[1]}${connecting[2] === '…' ? '…' : '。'}`
  const noConn = /^No connection to (.+)\.$/.exec(source)
  if (noConn) return `无法连接到 ${noConn[1]}。`
  const closed = /^Connection closed: (.*)$/.exec(source)
  if (closed) return `连接已关闭：${closed[1]}`
  const signingBack = /^Signing you back in as (.+)…$/.exec(source)
  if (signingBack) return `正在以 ${signingBack[1]} 身份重新登录…`
  const unknownEngine = /^The original engine for your (.+) character is unknown\. Its save is preserved on this device\.$/.exec(source)
  if (unknownEngine) return `无法识别你 ${unknownEngine[1]} 角色原本使用的引擎。存档已保留在此设备上。`
  const offlineNotice = /^(Stable|Trunk) · (Ready offline|Installed|Installation needs repair) · (.+)$/.exec(source)
  if (offlineNotice) return `${shellText(offlineNotice[1])} · ${shellText(offlineNotice[2])} · ${offlineNotice[3]}`
  const newOffline = /^A new character in (.+), on this device\.$/.exec(source)
  if (newOffline) return `在此设备上开始一局新的 ${newOffline[1]}。`
  const newOnline = /^A new game of (.+) on (.+)\.$/.exec(source)
  if (newOnline) return `在 ${newOnline[2]} 上开始一局新的 ${newOnline[1]}。`
  const stairs = /^Down the stairs to your game(, still open on the server)?\. (.+) lies below\.$/.exec(source)
  if (stairs) return `${stairs[1] ? '走下楼梯，继续服务器上仍在运行的游戏。' : '走下楼梯，继续你的游戏。'}下方是 ${stairs[2]}。`
  const editRcHost = /^Edit your (.+) rc file on ([^—]+?)(?: — (.+) reads? it too)?\. Shared with WebTiles on this server\.$/.exec(source)
  if (editRcHost) {
    const shared = editRcHost[3] ? `（${editRcHost[3].replace(/, | and /g, '、')} 也共用此配置）` : ''
    return `编辑你在 ${editRcHost[2]} 上的 ${editRcHost[1]} RC 配置文件${shared}。与此服务器上的 WebTiles 共享。`
  }
  const yourRc = /^Your rc file for (.+): the options crawl starts with(?: — (.+) reads? it too)?\.$/.exec(source)
  if (yourRc) {
    const shared = yourRc[2] ? `（${yourRc[2].replace(/, | and /g, '、')} 也共用此配置）` : ''
    return `${yourRc[1]} 的 RC 配置文件：Crawl 启动时读取的选项${shared}。`
  }
  const continueSave = /^Continue (.+?): (.+)\.$/.exec(source)
  if (continueSave) return `继续 ${continueSave[1]}：${continueSave[2]}。`
  const verLogin = /^(.+) shows its versions once you are logged in\.$/.exec(source)
  if (verLogin) return `登录后即可查看 ${verLogin[1]} 提供的版本。`
  const verNone = /^(.+) offers no games\.$/.exec(source)
  if (verNone) return `${verNone[1]} 未提供任何游戏。`
  const verSending = /^(.+) is sending its versions\.$/.exec(source)
  if (verSending) return `${verSending[1]} 正在发送版本列表。`
  const watchTitle = /^Watch · (.+)$/.exec(source)
  if (watchTitle) return `观战 · ${watchTitle[1]}`
  const morguesTitle = /^Morgues · (.+)$/.exec(source)
  if (morguesTitle) return `角色记录 · ${morguesTitle[1]}`
  const watchLede = /^(.+) · (connecting…|loading…|\d+ playing)$/.exec(source)
  if (watchLede) return `${watchLede[1]} · ${shellText(watchLede[2])}`
  const held = /^(\d+) new · press Y to bring them in$/.exec(source)
  if (held) return `新增 ${held[1]} 局 · 按 Y 刷新列表`
  const morguesLookLede = /^(.+) · looking on (.+)…$/.exec(source)
  if (morguesLookLede) return `${morguesLookLede[1]} · 正在${placeIn(morguesLookLede[2])}查找…`
  const morguesCount = /^(.+) · (\d+) games?$/.exec(source)
  if (morguesCount) return `${morguesCount[1]} · ${morguesCount[2]} 局游戏`
  const morguesLooking = /^Looking for (.+)'s morgues on (.+)…$/.exec(source)
  if (morguesLooking) return `正在${placeIn(morguesLooking[2])}查找 ${morguesLooking[1]} 的角色记录…`
  const readingOf = /^Reading (\d+) of (\d+)…$/.exec(source)
  if (readingOf) return `正在读取 ${readingOf[1]} / ${readingOf[2]}…`
  const noDeviceGames = /^(.+) has not finished a game on this device yet\.$/.exec(source)
  if (noDeviceGames) return `${noDeviceGames[1]} 尚未在此设备上完成任何游戏。`
  const noServerMorgues = /^(.+) has no morgues for (.+) yet\.$/.exec(source)
  if (noServerMorgues) return `${noServerMorgues[1]} 上尚无 ${noServerMorgues[2]} 的角色记录。`
  const unlistedMorgues = /^(.+) does not list (.+)'s morgues where Polished Crawl can read them\.$/.exec(source)
  if (unlistedMorgues) return `${unlistedMorgues[1]} 未在 Polished Crawl 可读取的位置列出 ${unlistedMorgues[2]} 的角色记录。`
  const failedMorgues = /^Could not read the morgues from (.+)\.$/.exec(source)
  if (failedMorgues) return `无法从${placeFrom(failedMorgues[1])}读取角色记录。`
  const moreMorgues = /^The newest (\d+); (\d+) older games? (?:is|are) on (.+)\.$/.exec(source)
  if (moreMorgues) return `显示最新 ${moreMorgues[1]} 局；${moreMorgues[3]} 上还有 ${moreMorgues[2]} 局更早的记录。`
  const noSuchMorgue = /^(.+) has no such morgue$/.exec(source)
  if (noSuchMorgue) return `${noSuchMorgue[1]} 上没有该角色记录`
  const keepsDoc = /^(.+) keeps it; it reads here\.$/.exec(source)
  if (keepsDoc) return `由 ${keepsDoc[1]} 保存，可在此阅读。`
  const copyDoc = /^Copy the (.+) as crawl wrote it, to paste anywhere\.$/.exec(source)
  if (copyDoc) return `复制原始${shellText(copyDoc[1])}内容，以便粘贴到任意位置。`
  const readFail = /^Could not read it here \((.+)\)\.$/.exec(source)
  if (readFail) return `无法在此读取（${shellText(readFail[1])}）。`
  const readRcFrom = /^Reading your rc file from (.+)…$/.exec(source)
  if (readRcFrom) return `正在从 ${readRcFrom[1]} 读取你的 RC 配置文件…`
  const loginRc = /^Log in to (.+) to read your rc file\.$/.exec(source)
  if (loginRc) return `请登录 ${loginRc[1]} 以读取你的 RC 配置文件。`
  const saveRcOn = /^Save it on (.+)\. It counts from the next game you start or continue\.$/.exec(source)
  if (saveRcOn) return `保存到 ${saveRcOn[1]}。将从下次开始或继续的游戏起生效。`
  const askAgain = /^Ask (.+) for the file again\.$/.exec(source)
  if (askAgain) return `重新向${placeFrom(askAgain[1])}请求该文件。`
  const revertRc = /^Put back the file as (.+) has it, and lose what was not saved\.$/.exec(source)
  if (revertRc) return `恢复为${placeIn(revertRc[1])}保存的版本，并丢弃未保存的更改。`
  const rcNoAns = /^No answer from (.+): your rc file could not be read\.$/.exec(source)
  if (rcNoAns) return `${rcNoAns[1] === 'this device' ? '此设备' : rcNoAns[1]} 无响应：无法读取你的 RC 配置文件。`
  const rcSame = /^Nothing to save: this is the file as (.+) has it\.$/.exec(source)
  if (rcSame) return `无需保存：内容与${placeIn(rcSame[1])}的版本一致。`
  const rcSavedOn = /^Saved on (.+)\. It counts from the next game you start or continue\.$/.exec(source)
  if (rcSavedOn) return `已保存到 ${rcSavedOn[1]}。将从下次开始或继续的游戏起生效。`
  const rcSaveNoAns = /^No answer from (.+)\. Your text is still here: try Save again\.$/.exec(source)
  if (rcSaveNoAns) return `${rcSaveNoAns[1]} 无响应。你的内容仍保留在此处，请重试保存。`
  const rcNotKept = /^(.+) did not keep it\. Your text is still here: try Save again\.$/.exec(source)
  if (rcNotKept) return `${rcNotKept[1]} 未能保存更改。你的内容仍保留在此处，请重试保存。`
  const takeOff = /^Take (.+) off the list\.$/.exec(source)
  if (takeOff) return `从列表中移除 ${takeOff[1]}。`
  const watchOn = /^Watch who is playing on (.+)\.$/.exec(source)
  if (watchOn) return `查看正在 ${watchOn[1]} 上游玩的玩家。`
  const yourName = /^Your name on (.+?)\.( Press X to type\.)?$/.exec(source)
  if (yourName) return `你在 ${yourName[1]} 上的用户名。${yourName[2] ? '按 X 输入。' : ''}`
  const loginTo = /^Log in to (.+)\.$/.exec(source)
  if (loginTo) return `登录到 ${loginTo[1]}。`
  const regName = /^What your name will be on (.+?)\.( Press X to type\.)?$/.exec(source)
  if (regName) return `你在 ${regName[1]} 上要使用的用户名。${regName[2] ? '按 X 输入。' : ''}`
  const regOn = /^Register on (.+)\.$/.exec(source)
  if (regOn) return `在 ${regOn[1]} 上注册。`
  const newAcc = /^A new account on (.+)$/.exec(source)
  if (newAcc) return `在 ${newAcc[1]} 上创建新账号`
  const notAddr = /^(.+) is not an address\.$/.exec(source)
  if (notAddr) return `${notAddr[1]} 不是有效的服务器地址。`
  const contMode = /^\(continue (.+)\)$/.exec(source)
  if (contMode) return `（继续${shellText(contMode[1])}）`
  const endedUnexp = /^Unfortunately your game ended unexpectedly\.(?: \((.+)\))?$/.exec(source)
  if (endedUnexp) return `很遗憾，你的游戏意外终止。${endedUnexp[1] ? `（${endedUnexp[1]}）` : ''}`
  const watchedCancel = /^(.+) quit before creating a character\.$/.exec(source)
  if (watchedCancel) return `${watchedCancel[1]} 在创建角色前退出了游戏。`
  const watchedSaved = /^(.+) stopped playing \(saved\)\.$/.exec(source)
  if (watchedSaved) return `${watchedSaved[1]} 已停止游玩（游戏已保存）。`
  const watchedCrash = /^(.+?)'s? game crashed\.$/.exec(source)
  if (watchedCrash) return `${watchedCrash[1]} 的游戏崩溃了。`
  const watchedErr = /^(.+?)'s? game was terminated due to an error\.$/.exec(source)
  if (watchedErr) return `${watchedErr[1]} 的游戏因错误而终止。`
  const watchedDisc = /^(.+) has been disconnected\.$/.exec(source)
  if (watchedDisc) return `${watchedDisc[1]} 已断开连接。`
  const watchedUnexp = /^(.+?)'s? game ended unexpectedly\.(?: \((.+)\))?$/.exec(source)
  if (watchedUnexp) return `${watchedUnexp[1]} 的游戏意外终止。${watchedUnexp[2] ? `（${watchedUnexp[2]}）` : ''}`
  const watchedDied = /^(.+) died$/.exec(source)
  if (watchedDied) return `${watchedDied[1]} 阵亡了`
  const watchedWon = /^(.+) won$/.exec(source)
  if (watchedWon) return `${watchedWon[1]} 胜利了`
  const watchedWasDisc = /^(.+) was disconnected$/.exec(source)
  if (watchedWasDisc) return `${watchedWasDisc[1]} 已断开连接`
  const watchedTitle = /^(.+)’s game (was quit|was abandoned|was saved|crashed|stopped with an error|ended)$/.exec(source)
  if (watchedTitle) {
    const suffix: Record<string, string> = {
      'was quit': '的游戏已退出',
      'was abandoned': '的角色已被放弃',
      'was saved': '的游戏已保存',
      crashed: '的游戏崩溃了',
      'stopped with an error': '的游戏因错误停止',
      ended: '的游戏已结束',
    }
    return `${watchedTitle[1]} ${suffix[watchedTitle[2]]}`
  }
  const fitsRows = /^Fits (\d+) rows? on this screen\.$/.exec(source)
  if (fitsRows) return `此屏幕可容纳 ${fitsRows[1]} 行。`
  const fitsLines = /^Fits (\d+) lines? at this scale\.$/.exec(source)
  if (fitsLines) return `此缩放比例下可显示 ${fitsLines[1]} 行。`
  const exportedSave = /^Exported (Stable|Trunk) save \((.+)\)\.$/.exec(source)
  if (exportedSave) return `已导出${exportedSave[1] === 'Trunk' ? '开发版' : '稳定版'}存档（${exportedSave[2]}）。`
  const importedSave = /^Imported (Stable|Trunk) save\. Choose Continue to play\.$/.exec(source)
  if (importedSave) return `已导入${importedSave[1] === 'Trunk' ? '开发版' : '稳定版'}存档，点击「继续」即可游玩。`
  const installBeforeImport = /^Install matching DCSS (Stable|Trunk) \((.+)\) before importing this save\.$/.exec(source)
  if (installBeforeImport) return `导入前请先安装匹配的 DCSS ${installBeforeImport[1] === 'Trunk' ? '开发版' : '稳定版'}（${installBeforeImport[2]}）。`
  const quotaRemaining = /^(\d+) \/ (\d+) remaining$/.exec(source)
  if (quotaRemaining) return `剩余 ${quotaRemaining[1]} / ${quotaRemaining[2]} 次`
  const quotaLocked = /^Locked · unlocks in (?:(\d+)h )?(?:(\d+)m)?$/.exec(source)
  if (quotaLocked && (quotaLocked[1] || quotaLocked[2])) {
    const h = quotaLocked[1] ? `${quotaLocked[1]} 小时` : ''
    const m = quotaLocked[2] ? `${quotaLocked[2]} 分钟` : ''
    return `已锁定 · ${h}${h && m ? ' ' : ''}${m}后恢复`
  }
  if (source === 'Locked · limit reached') return '已锁定 · 已达 24 小时上限'
  const quotaReachedSub = /^24h transfer limit reached \((\d+)\/(\d+)\)$/.exec(source)
  if (quotaReachedSub) return `24 小时额度已用完（${quotaReachedSub[1]}/${quotaReachedSub[2]}）`
  return copy.get(source.charAt(0).toUpperCase() + source.slice(1)) ?? source
}

export function settingControlLabel(action: 'previous' | 'next' | 'reset' | 'value', label: string, value = ''): string {
  if (!isZh()) return action === 'reset' ? `Reset ${label} to default` : action === 'value' ? `${label}: ${value}. Advance value` : `${label} ${action}`
  const name = shellText(label)
  if (action === 'reset') return `将${name}恢复为默认值`
  if (action === 'value') return `${name}：${shellText(value)}。切换到下一项`
  return `${name}：${action === 'previous' ? '上一项' : '下一项'}`
}

/** Translate the app's action prefix, not the server's variant name. */
export function gameChoice(source: string): string {
  if (!isZh()) return source
  return source.split('\n').map(line =>
    line.replace(/^(Play|Continue) (.+)$/, (_, action: string, name: string) => {
      const version = name.replace(/\bDCSS trunk\b/, 'DCSS 开发版')
      return `${action === 'Play' ? '游玩' : '继续'} ${version}`
    }),
  ).join('\n')
}

export function offlineState(channel: 'Stable' | 'Trunk', ready: boolean, version: string): string {
  return `${isZh() ? (channel === 'Stable' ? '稳定版' : '开发版') : channel} · ${shellText(ready ? 'Ready offline' : 'Installation needs repair')} · ${version}`
}

/** The raw action has already been parsed; preserve its printed key. */
export function actionCopy(label: string, key: string | null): string {
  if (!isZh() || !key) return label
  const marker = `(${key})`
  const at = label.indexOf(marker)
  const before = at < 0 ? label : label.slice(0, at)
  const after = at < 0 ? '' : label.slice(at + marker.length)
  const inWord = /^[a-z]$/i.test(key) && (/[a-z]$/i.test(before) || /^[a-z]/i.test(after))
  const verb = (before + (inWord ? key : '') + after).trim().toLowerCase()
  const zh = copy.get(verb)
  return zh ? `${zh} (${key})` : label
}
