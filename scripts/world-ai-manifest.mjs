/**
 * 修仙界大地图 AI 原画清单（对齐秘境 realms/*.png 国风水彩）
 *
 * 生成后：node scripts/gen-world-ai-assets.mjs && npm run assets:optimize
 */
export const WORLD_MAP_PROMPT =
  'Chinese xianxia cultivation world panorama map, wide 16:9 landscape aerial view of an entire mystical jianghu realm. Gouache guofeng illustration matching secret realm banner art: dark indigo night sky #141828, layered misty mountain ranges, winding jade rivers and spirit clouds, ancient Chinese pavilions and sect halls on peaks, hidden market alleys in canyon shadows, glowing cave entrances, purple spirit vortex near rift cliffs, floating islands with pagodas, golden warm rim light on peaks, ethereal atmosphere, painterly brush texture, rich detail but calm composition for UI overlay. NO text, NO labels, NO watermark, NO UI buttons, NO map pins or circles.'

export const WORLD_MAP_FILES = [
  {
    src: 'world-map.png',
    dest: 'client/public/assets/ui/backgrounds/world-map.png',
  },
]
