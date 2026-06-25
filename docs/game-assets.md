# 游戏美术资源（国风插画）

## 目录

| 路径 | 用途 |
|------|------|
| `client/public/assets/icons/kinds/` | 按 **图标 kind** 的通用立绘 |
| `client/public/assets/icons/templates/` | 按 **templateId** 的具名道具（覆盖 kind） |
| `client/public/assets/ui/nav/` | 顶栏导航小图标 |
| `client/public/assets/realms/` | 秘境卡片横幅（3:1 氛围图） |
| `client/public/assets/ui/backgrounds/` | 全页氛围背景（百宝阁、洞府、秘境、宗门） |
| `client/public/assets/ui/home/` | 洞府各设施内景（弹窗头图 / 热区预览） |
| `client/public/assets/ui/market/` | 交易会区域配图 |
| `client/public/assets/ui/sect/` | 三派宗门设施弹窗头图（join / spells / donate / tasks） |
| `client/public/assets/ui/cursor/` | 全局鼠标指针（`style.css`） |
| `client/public/assets/portraits/` | 角色 / 灵兽 / 战斗单位圆形头像 |
| `client/public/assets/ui/combat/` | 战斗场景背景、投掷物图标 |

## 运行时

| 模块 | 函数 / 组件 |
|------|-------------|
| 道具格 | `resolveItemIconAsset()` → `ItemIcon.vue`（PNG 失败回退 `ItemIconGlyph.vue`） |
| 顶栏 | `NAV_ITEMS` + `resolveNavIcon()` → `NavIcon.vue` |
| 秘境列表 | `REALM_BANNER_FILE` + `resolveRealmBanner()` → `RealmCard.vue` |
| 百宝阁等整页 | `PAGE_BACKGROUND_FILE` + `resolvePageBackground('shop')` → `ShopView.vue` |
| 洞府 | `home-yard.png` + `HOME_ZONE_FILE` + `resolveHomeZoneImage()` → `HomeView.vue` |
| 秘境 | `realm-world-map.png` + `REALM_MAP_HOTSPOTS` + 现有 `realms/*.png` 悬停预览 → `SecretRealmView.vue` |
| 修仙界 | `world-map.png` + `WORLD_HOTSPOTS` → `WorldView.vue`（`worldAssets.js`） |
| 宗门 | `sect-*-hall.png` / `sect-select-bg.png` + `resolveSectZoneImage()` → `SectView.vue` |
| 头像 | `PORTRAIT_FILE` + `resolvePortraitAsset()` → `PortraitAvatar.vue`（顶栏、属性、驭兽、战斗） |

配置集中在 `client/src/utils/gameAssets.js`。

## 头像（portraits）

`config/pets.json` / `config/combat.json` 的 `portrait` 字段（单字）映射到 PNG：

| portrait | 文件 | 用途 |
|----------|------|------|
| 青（侠旧档同映射） | player-default.png | 玩家默认 |
| 剑云雪紫墨 | player-*.png | 玩家随机头像 |
| 狐龟兽狼蛇龙 | pet-*.png | 可孵化灵兽 |
| 魅蜥匪石蝠修影妖 | foe-*.png | 秘境 / 战斗遭遇 |

### 玩家 Q 版（AI 原画，推荐）

```bash
npm run assets:portraits:prompts    # 打印 6 张 GenerateImage 英文提示词
# 在 Cursor 用 GenerateImage 生成 PNG，文件名见 manifest，放入项目 assets/
npm run assets:portraits:ai         # 复制并裁切 256² → public/portraits
```

提示词定义：`scripts/portrait-ai-manifest.mjs`。风格为 **Q 版 chibi**、深色底 `#141828`、无文字水印。

灵兽 / 妖兽仍可用程序化占位：

```bash
npm run assets:portraits
npm run assets:combat
npm run assets:optimize
```

## 战斗场景与投掷物

| 文件 | 说明 |
|------|------|
| `arena-bg.png` | 战斗弹窗内场景底图（雾气、灵焰点缀） |
| `proj-body-slash.png` | 炼体 / 普攻 |
| `proj-arcane-bolt.png` | 咒法（离火咒等） |
| `proj-arcane-lance.png` | 神识刺 |
| `proj-wind.png` | 疾风步 |
| `proj-shield.png` | 护体诀 |
| `proj-default.png` | 兜底 |

`resolveCombatProjectile()` 按 `spellId` / `school` 选图；演算时从施法者飞向目标。

## 锁妖塔（tower）

| 路径 | 用途 |
|------|------|
| `client/public/assets/ui/tower/` | 入口/大厅/分层背景 SVG、格子图标、NPC 头像 |
| `client/public/assets/audio/bgm/tower.wav` | 锁妖塔入口 BGM |
| `tower_f1.wav` … `tower_f5.wav` | 闯塔各层氛围（`resolveTowerSceneBgm`） |

| 模块 | 说明 |
|------|------|
| `towerAssets.js` | `resolveTowerEntryImage` / `tileStyleForCell` / `resolveTowerNpcPortrait` |
| `DemonTowerView.vue` | 闯塔主界面、侧栏、对话、通关弹窗 |
| `config/demon-tower.json` | 五层地图、NPC/石碑、战败重来次数 |

生成占位 BGM：

```bash
node scripts/gen-bgm.mjs   # 含 tower.wav
```

## 压缩体积

生成图默认很大，发布前请在**项目根**执行：

```bash
npm install sharp --save-dev   # 首次
npm run assets:optimize
```

规则见 `scripts/optimize-game-assets.mjs`：图标 256²、导航 128²、秘境横幅 960×360。

## 鼠标指针

| 文件 | 说明 |
|------|------|
| `cursor-xiuxian.png` | 32×32，灵焰剑尖造型，金边玉色；`style.css` 热点 `5 3` |

源图可放在 Cursor 项目 `assets/cursor-xiuxian.png`，用 sharp 缩放到 `public`：

```bash
node -e "require('sharp')('…/assets/cursor-xiuxian.png').resize(32,32,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).toFile('client/public/assets/ui/cursor/cursor-xiuxian.png')"
```

## 风格规范

- 国风 gouache 上色插画；道具图标单体居中、无字。  
- 背景深蓝 `#141828`，与 UI 面板融合。  
- 稀有度仍用 `ItemIcon` 外圈 `RARITY_RING`，不另做五套图。

## 道具映射（templateId）

| templateId | 名称 | 文件 |
|------------|------|------|
| herb_001 | 金针草 | herb-golden-needle.png |
| herb_002 | 青藤叶 | herb-green-vine.png |
| herb_003 | 寒水芝 | herb-cold-shroom.png |
| herb_004 | 赤焰花 | herb-flame-flower.png |
| herb_005 | 厚土参 | herb-earth-ginseng.png |
| herb_006 | 铁线蕨 | herb-iron-fern.png |
| herb_007 | 雾露菇 | herb-mist-mushroom.png |
| herb_008 | 风吟花 | herb-wind-flower.png |
| herb_010～012, 020～024, 030 | 见 `gameAssets.js` | templates/*.png |
| herb_013 | 雷纹竹 | herb-thunder-bamboo.png |
| cald_001 / fire_001 | 陶鼎 / 凡火 | cauldron.png / fire.png（templates 内复用） |
| cald_010～030, fire_010～030 | 高阶鼎火 | cald-*.png / fire-*.png |

未登记 templateId 时回退 **kind 图** → 再回退 **SVG**。

## 导航

| path | 文件 |
|------|------|
| /shop | nav-shop.png |
| /inventory | nav-inventory.png |
| /market-stall | nav-stall.png |
| /exchange | nav-exchange.png |
| /alchemy | nav-alchemy.png |
| /cultivation | nav-cultivation.png |
| /secret-realm | nav-realm.png |

## 秘境横幅

| realmId | 秘境名 | 文件 |
|---------|--------|------|
| realm_forest | 青木林 | realm-forest.png |
| realm_marsh | 灵犀沼泽 | realm-marsh.png |
| realm_mine | 玄铁矿脉 | realm-mine.png |
| realm_volcano | 地肺火窟 | realm-volcano.png |
| realm_ice | 万年玄冰洞 | realm-ice.png |
| realm_desert | 流沙荒漠 | realm-desert.png |
| realm_abyss | 幽冥洞天 | realm-abyss.png |
| realm_ruins | 上古遗迹 | realm-ruins.png |
| realm_thunder | 雷泽 | realm-thunder.png |
| realm_void | 虚空裂缝 | realm-void.png |
| realm_chaos | 混沌源地 | realm-chaos.png |

## 洞府（`/home`）

| 文件 | 用途 |
|------|------|
| `ui/backgrounds/home-yard.png` | 洞府主场景 16:9（对齐 `shop-pavilion` 国风 gouache） |
| `ui/home/home-warehouse.png` | 仓库内景 |
| `ui/home/home-equipment.png` | 装备阁内景 |
| `ui/home/home-spirit-field.png` | 灵田内景 |
| `ui/home/home-alchemy.png` | 炼丹炉内景 |
| `ui/home/home-cultivation.png` | 修炼室内景 |
| `ui/home/home-combat.png` | 试炼场内景 |
| `ui/home/home-pets.png` | 驭兽栏内景 |

生成：`GenerateImage`（提示词见 `STYLE_PROMPT_SUFFIX`）→ `node scripts/gen-cave-dwelling-assets.mjs` → `npm run assets:optimize`。

## 修仙界大地图（`/world`）

| 文件 | 用途 |
|------|------|
| `ui/backgrounds/world-map.png` | 世界模块主场景 16:9（国风水彩，氛围对齐 `realms/*.png` 秘境横幅） |

AI 原画：`npm run assets:world:prompts` 查看英文提示词 → `GenerateImage` 生成 `world-map.png` 到 Cursor `assets/` → `npm run assets:world:ai`。

地标热区坐标在 `client/src/utils/worldAssets.js` 的 `WORLD_HOTSPOTS`，换图后可按画面微调 `left` / `top`。

## 宗门（`/sect`）

| 文件 | 用途 |
|------|------|
| `ui/backgrounds/sect-select-bg.png` | 未入门三派选门 |
| `ui/backgrounds/sect-guiwang-hall.png` | 鬼王宗主场景 |
| `ui/backgrounds/sect-qingyun-hall.png` | 青云宗主场景 |
| `ui/backgrounds/sect-chanxin-hall.png` | 禅心寺主场景 |
| `ui/sect/{guiwang\|qingyun\|chanxin}/sect-*-{join\|spells\|donate\|tasks}.png` | 各设施弹窗头图 |
| `ui/sect/select/sect-join.png` | 拜师选门头图 |

AI 原画（对齐百宝阁 gouache 风格）：`GenerateImage` 生成到 Cursor `assets/` → `npm run assets:sects:ai`。  
程序化占位（SVG）：`npm run assets:sects` / `assets:sects:force`。

## 新增资源 checklist

1. PNG 放入对应目录（文件名 ASCII）。  
2. 在 `gameAssets.js` 登记 `TEMPLATE_ICON_FILE` / `REALM_BANNER_FILE` / `NAV_ITEMS`。  
3. `npm run assets:optimize`  
4. 刷新游戏验证；缺图自动回退 SVG 或导航首字。

## PNG vs SVG

| 场景 | 建议 |
|------|------|
| 仓库 / 商店 / 交易所 | PNG 立绘 |
| 导航 / 秘境卡片 | PNG + 渐变遮罩保证文字可读 |
| 调试对比 | `<ItemIcon force-svg />` |
