/**
 * public/ 目录静态资源 URL（兼容 Vite base 与 Electron file://）
 * @param {string} path 如 /assets/ui/auth/login-bg.png
 */
export function publicAssetUrl(path) {
  const normalized = path.startsWith('/') ? path.slice(1) : path
  const base = import.meta.env.BASE_URL ?? '/'
  if (base === '/' || base === '') return `/${normalized}`
  const prefix = base.endsWith('/') ? base : `${base}/`
  return `${prefix}${normalized}`
}
