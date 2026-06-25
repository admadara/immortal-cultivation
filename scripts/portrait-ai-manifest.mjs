/**
 * 玩家 Q 版头像 AI 原画清单（GenerateImage 提示词 + 输出文件名）
 * 生成到 assets/ 或 CURSOR_ASSETS_DIR 后执行 gen-portrait-ai-assets.mjs
 */

export const PORTRAIT_AI_STYLE =
  'Q-version chibi game avatar, cute oversized head small body, Chinese xianxia cultivator, bust portrait centered, soft gouache shading, clean edges, single character, no text, no watermark, no UI frame'

export const PORTRAIT_AI_BG =
  'solid flat dark indigo background color #141828, subtle golden rim light on character'

/** @type {{ key: string, file: string, prompt: string }[]} */
export const PLAYER_PORTRAIT_AI = [
  {
    key: '青',
    file: 'player-default.png',
    prompt: `${PORTRAIT_AI_STYLE}, young male disciple, teal-blue hanfu robe, jade hairpin, calm smile, holding folded fan, ${PORTRAIT_AI_BG}`,
  },
  {
    key: '剑',
    file: 'player-sword.png',
    prompt: `${PORTRAIT_AI_STYLE}, young male sword cultivator, brown leather accents, short hair, confident grin, one hand on ornate iron sword hilt, ${PORTRAIT_AI_BG}`,
  },
  {
    key: '云',
    file: 'player-cloud.png',
    prompt: `${PORTRAIT_AI_STYLE}, serene female cultivator, flowing white-cyan cloud robes, long black hair, gentle eyes, small cloud wisps around shoulders, ${PORTRAIT_AI_BG}`,
  },
  {
    key: '雪',
    file: 'player-snow.png',
    prompt: `${PORTRAIT_AI_STYLE}, pale-skinned cultivator, white fur-trim winter cloak, silver hair accessory, cool blue eyes, frost sparkle motes, ${PORTRAIT_AI_BG}`,
  },
  {
    key: '紫',
    file: 'player-mystic.png',
    prompt: `${PORTRAIT_AI_STYLE}, mystic spellcaster, deep purple robes, golden talisman on chest, glowing violet eyes, floating rune particles, ${PORTRAIT_AI_BG}`,
  },
  {
    key: '墨',
    file: 'player-shadow.png',
    prompt: `${PORTRAIT_AI_STYLE}, shadow rogue cultivator, black hood and mask half face, dark grey ninja-style outfit, subtle teal edge light, mysterious, ${PORTRAIT_AI_BG}`,
  },
]
