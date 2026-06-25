# 项目框架

| 层级 | 技术 |
|------|------|
| 服务端 | Node.js |
| 前端 | Vue 3 + Vite + Pinia |
| 数据库 | SQLite |

# 修仙炼丹

详细数值见 `config/`。

## 0. 灵石、引导与 BGM
- **灵石**：服务端扣款必须为正整数；不足时 `deductSpiritStones` 返回失败（`NOT_ENOUGH_SPIRIT_STONES` / `INSUFFICIENT_SPIRIT_STONES`），数据库迁移会将负灵石归零  
- **引导页**（`/`）：首次须点击「踏入仙途」解锁浏览器音频（`localStorage: xiuxian_audio_unlocked`），再进入登录或已登录的百宝阁  
- **登录页**（`/login`）：全屏国风背景 + 牌匾表单框 + 徽标；资源 `npm run assets:login` → `client/public/assets/ui/auth/`  
- **BGM**：引导 `splash.wav`、登录 `login.wav`，及各主场景/洞府子场景/战斗曲；`npm run assets:bgm`  
- **战斗入场**：打开战斗弹窗时约 1.5s「交锋」过渡动画，并切换战斗 BGM  

## 1. 用户与仓库
- 登录 / 注册  
- **洞府**（`/home`）：主场景 `client/public/assets/ui/backgrounds/home-yard.png`（国风 gouache，对齐百宝阁）；各设施内景 `assets/ui/home/home-*.png` 作弹窗头图；热区 **仓库 / 装备阁 / 灵田 / 炼丹炉 / 修炼室 / 试炼场 / 驭兽栏**  
- **装备获取**：百宝阁「法器专柜」、秘境、宗门、地摊；洞府装备阁 **不可购买**  
- 道具实例含 `createdAt`；**入库后** roll 浮动与变异（`economy.json` → `mutationRoll: onWarehouseEntry`）

## 1b. 灵田（`config/spirit-field.json`）
- **灵种**：仅对应稀有/传说/仙珍药草（`seed_020` 等）；高级药材掉落按概率 **替换为灵种**（秘境、地摊等）  
- 6 块灵田：播种消耗仓库灵种，到时收获对应药草  
- 地摊池含灵种，高级药草权重下调

## 2. 道具
- 药草、药鼎、丹火（凡火无属性；异火带属性）  
- 丹火 **火种**：每秒 −1；**可买卖、不可修理**；`fuelMax` 随稀有度升高（`alchemy.json` / `item-templates.json`）  
- 稀有度：平凡 → 仙珍  

## 2b. 术法学习
- 宗门术法可 **学习并升级**；含攻击、护体与 **战斗属性增益** 术法  
- 顶栏境界悬停显示 **当前层经验进度条**（`exp` / `expToNextLayer`）

## 3. 百宝阁（`config/treasure-pavilion.json`）
- 出售所有 **平凡、珍品** 模板道具  
- **购买丹方**：购入 `丹方` 图纸入仓（非成品丹），炼丹凝丹时须已学对应丹方  
- **直购成丹**：成品丹药（含 **回春丹/聚灵丹/复元丹** 恢复气血灵力，**力战丹/凝神丹/疾风丹** 等战斗属性丹，二层及以上生效）  
- **废丹** `pill_000` 可回收：价格 = 本炉药材模板基准总价 × **10%**  
- 火种、凡火等可在此购买  

## 4. 交易会（`/market`）
- 场景式入口（`market-fair.png`），热区打开 **神秘地摊** / **交易所**（原路由重定向至此）  
- 中央区域预留扩展（拍卖行等）  
- **神秘地摊**：服务器刷新；盲盒感；可出高价值货；100 灵石/格  
- **交易所**：手续费 **10%**  
- 地摊购买：揭晓 → 入库时 roll 属性  

## 4a. 宗门（`/sect`）
- 场景 `sect-hall.png` + 热区（占位约 9%～12%，预留扩展）：**山门拜师** / **传功殿** / **功德殿** / **任务榜**  
- **术法等级**：`config/spells.json` → `spellProgression`；初修/升级消耗随等级递增；最高 10 级  
- **战斗增益术**：蛮牛劲/磐石诀/轻身术/聚灵诀/凝神咒（单维属性）、五气朝元（五维）；战斗内对自身施放，可叠加至 `combatBuffCap`  
- 捐献、任务见 `config/sect.json`  

## 4b. 界面
- 自定义鼠标：`client/public/assets/ui/cursor/cursor-xiuxian.png`  

## 5. 体力（`config/stamina.json`）
- 上限 160；每 5 分钟 +1  
- 炼丹每秒 −1；秘境按档扣体力  

## 6. 秘境（`config/secret-realm.json`）
- 大地图 `realm-world-map.png` + 热区点击进入探索；悬停显示详情（沿用各秘境 `realms/*.png` 横幅，不单独重绘）
- 共 **11** 处秘境（练气×3 → 筑基×3 → 金丹×2 → 元婴/化神/炼虚各 1）  
- **分步探索**：弹窗逐节点展示（进入→深入→可选奇遇抉择→搜寻→灵石/材料→途中奇遇→返程→结案）  
- **特殊奇遇**：各秘境可配 `specialEncounters`（多选项，立即生效）；另有全局 `exploration.defaultSpecialEncounters`  
- **探险历史**：`secret_realm_expeditions` 表记录每次结案摘要  
- 消耗体力探索；**灵石 + 材料必给**（`lootPool` 均匀随机，`lootRolls` 次）  
- **奇遇**（经验 / 受伤 / 稀有掉落 / 无）与基础奖励 **独立 roll**  
- 专属材料见 `item-templates.json`（如雾露菇、冰魄莲、混沌莲子等）  
- **秘境妖兽战**：各秘境 `combatEncounters` 配置可遭遇的 `encounterId`（定义在 `combat.json`）；探索约 32% 概率触发战斗节点，胜利可掉妖兽蛋 / 捕捉（见遭遇 `drops`、`captureSpeciesId`）  
- **探索负面**：到期自动消失（经验惩罚解除）；**灵石驱散** 50/条（修炼/秘境页）；**灵根扣减不恢复**  

## 6b. 试炼场与驭兽
- **洞府试炼场**（`source: training`）：仅测试战斗流程，**无**灵石、材料、妖兽蛋与捕捉  
- **驭兽**：蛋来自秘境战斗掉落或宗门奖励等；孵化见 `config/pets.json`  

## 7. 丹药（`config/pills.json`）
- **exact**（凝丹进池）：七维均为 **药液 ≥ 丹方 `liquid`**（阴阳目标为 0 时亦只需 ≥0，可有阴/阳）  
- **range**（区间丹）：如 **杂色丹** `pill_099`，`liquidRange.need_sum_wuxing` 5～29，其它维为 0  
- 部分丹方 `requiredHerbTemplateIds`、`minRealm`  
- 经验阴阳加成：仅丹方声明的阴/阳，有上限  
- 成丹药引：特殊药材 `pillBonuses` 在凝丹时写入实例，服用时叠加（见 §8）  
- 新手丹：`pill_100`～`pill_102`  

## 8. 炼丹药材成丹加成（`item-templates.json` → `pillBonuses`）
- 部分药材带 **成丹药引**：凝丹时按本炉投入次数汇总，写入丹药 `meta.craftBonuses`
- `exp_flat` / `exp_percent`：服用经验类丹药时额外加成；`root_extra`：补根类丹方灵根效果 +δ%
- 叠乘：`stack: once` 用过即生效一次；`per_use` 按投入次数叠（如阴阳草每次 +25 经验）

## 9. 炼丹（`config/alchemy.json`）
- **每人同时仅 1 场**  
- **每秒最多 1 味药**；下 tick 融药  
- 凝丹：本 tick 入液 + 五行 + 阴阳 **之后** 读药液；**已学且药液满足** 的丹方进入候选池，必含废丹（权重 5%～30%，与炉鼎/丹火品质有关），再按药液接近度加权随机（精确匹配不再必成）  
- 药鼎 **不降温**；凡火升温高，高阶火升温慢、可带 `coolPerTick`  
- 过热：`T_max < T ≤ T_max+50` 高危；`> T_max+50` 炸炉  
- 炸炉：**部分返还** 鼎内未耗尽药材（`explosion.herbReturn.rate`）；药液清空  
- 掉线 / 中断：**视为炸炉**  
- 高品鼎：成丹产出倍率 ↑、炸炉负面减免 ↑  

## 10. 配置文件

| 文件 | 内容 |
|------|------|
| `config/alchemy.json` | 炼丹、温度、炸炉、成丹 |
| `config/pills.json` | exact / range 丹方 |
| `config/treasure-pavilion.json` | 百宝阁、废丹回收 |
| `config/stamina.json` | 体力 |
| `config/economy.json` | 交易所、入库变异 |
| `config/secret-realm.json` | 秘境 |
| `config/market-stall.json` | 地摊 |
| `config/item-templates.json` | 道具模板 |
| `config/treasure-pavilion-catalog.json` | 百宝阁完整价目（生成） |
| `docs/simulate-补根丹.md` | 补根丹模拟 v2 |
| `server/` | Node API、炼丹 tick |

### 服务端（SQLite：`server/data/game.db`）

```bash
cd server && npm install && npm run dev
```

### 前端（浏览器开发）

```bash
cd client && npm install && npm run dev
```

### Windows 桌面客户端（exe）

默认连接测试服 **`http://43.153.227.131:3000`**（见 `client/.env.production`）。

```bash
cd client
npm install
npm run build:win:portable   # 输出 release/修仙炼丹-1.0.0-便携.exe
# 或安装包：npm run build:win
```

本地调试窗口（仍用 Vite，API 可走代理或 `npm run dev:remote` 直连测试服）：

```bash
npm run dev:electron
```

### Android APK

需安装 **Android Studio**（含 JDK 与 Android SDK）。详见 [`client/BUILD-ANDROID.md`](client/BUILD-ANDROID.md)。

```bash
cd client
npm install
npm run build:apk
```

产物：`client/android/app/build/outputs/apk/debug/app-debug.apk`。API 地址在 `client/.env.android`。

浏览器打开 http://localhost:5173（本机），或终端里 Vite 打印的 **Network** 地址。登录后进入 **修仙界** 大地图（`/world`），点击地标前往百宝阁、暗市、宗门、洞府、秘境等；旧路由（如 `/shop`）仍可直接访问。

局域网访问需同时启动 `server` 与 `client`；前端已配置 `host: true`，API 经 Vite 代理到本机 3000 端口。

**API 摘要**（请求头 `X-User-Id`）：

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册 `{ username, password }` |
| POST | `/api/auth/login` | 登录，返回 `token`（Bearer） |
| POST | `/api/auth/logout` | 退出 |
| POST | `/api/shop/treasure-pavilion/recycle-waste` | 废丹回收 `{ itemId }` |
| GET | `/api/pills/preview/:itemId` | 丹药效果预览（可读文案、是否可服、警告） |
| POST | `/api/pills/consume` | 服用丹药 `{ itemId }`（经验/灵根/属性 buff） |
| GET | `/api/users/me` | 用户 + 仓库 |
| GET | `/api/shop/treasure-pavilion/catalog` | 价目表 |
| POST | `/api/shop/treasure-pavilion/buy` | 购买 `{ templateId }` 扣灵石 |
| POST | `/api/alchemy/start` | `{ cauldronItemId, pillFireItemId }` |
| POST | `/api/alchemy/:id/add-herb` | `{ itemId }` |
| POST | `/api/alchemy/:id/tick` | 推进 1 秒 |
| POST | `/api/alchemy/:id/auto-tick` | 自动 tick |
| POST | `/api/alchemy/:id/consolidate` | 凝丹 |
| GET | `/api/secret-realm/realms` | 秘境列表（含是否可进、体力） |
| GET | `/api/secret-realm/history` | 探险历史（最近完成记录） |
| POST | `/api/secret-realm/:realmId/explore/start` | 开始分步探索（扣体力，返回节点序列） |
| POST | `/api/secret-realm/expedition/:id/choice` | 奇遇抉择 `{ nodeId, choiceId }` |
| POST | `/api/secret-realm/expedition/:id/complete` | 结案结算（发灵石/材料/途中奇遇） |
| GET | `/api/market/stall` | 神秘地摊 6 格 + 刷新时刻/下次刷新 ISO/倒计时文案 |
| POST | `/api/market/stall/buy` | 购买地摊格 `{ slotId }` |
| GET | `/api/market/exchange/listings` | 交易所挂单 |
| POST | `/api/market/exchange/sell` | 上架 `{ itemId, price }` |
| POST | `/api/market/exchange/buy` | 购买挂单 `{ listingId }` |
| POST | `/api/market/clear-injuries` | 灵石驱散探索负面（50/条） |

重新生成价目：`node scripts/gen-treasure-catalog.mjs`

## 11. 美术资源

- 道具图标、顶栏导航、秘境横幅：**国风 PNG**（`client/public/assets/`），`gameAssets.js` 统一解析；缺图回退 SVG 或文字。
- 换图 / 映射表 / 压缩命令见 [`docs/game-assets.md`](docs/game-assets.md)。发布前建议：`npm run assets:optimize`。

## 12. 实现时可再确认

| 主题 | 建议 |
|------|------|
| 百宝阁单价 | 按 `priceFormula` 生成目录后试玩调价 |
| 炸炉返还 50% | 是否按味、按属性条分别折算 |
| 补根丹精确成丹 | 模拟显示阴阳难归零，见 `docs/simulate-补根丹.md` |
| 区间丹扩展 | 新增 `matchType: range` + `liquidRange` 即可 |
| 并发与作弊 | 炼丹状态仅存服务端；tick 由服务器推进 |
| 战斗认证 | 生产环境需 `Bearer` 令牌；仅开发可设 `ALLOW_DEV_USER_HEADER=1` 使用 `X-User-Id` |
| 战斗校验 | 指令服务端校验技能/目标/丹药；宗门/秘境任务须绑定已结束的 `combatSessionId` |
