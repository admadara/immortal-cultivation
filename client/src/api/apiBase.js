/** 测试环境 API（桌面版 / 生产构建默认） */
export const TEST_API_ORIGIN = 'http://43.153.227.131:3000'

const DEFAULT_DEV_PROXY = 'http://127.0.0.1:3000'

function normalizeOrigin(url) {
  return String(url || '').replace(/\/$/, '')
}

/** 开发代理目标（与 vite.config server.proxy['/api'].target 一致） */
export function getApiProxyTarget() {
  const configured = normalizeOrigin(import.meta.env.VITE_API_BASE)
  if (configured) return configured
  if (import.meta.env.DEV) {
    return normalizeOrigin(import.meta.env.VITE_API_PROXY) || DEFAULT_DEV_PROXY
  }
  return TEST_API_ORIGIN
}

/**
 * @returns {string} 例如 http://43.153.227.131:3000/api 或 /api（开发走 Vite 代理）
 */
export function resolveApiUrl(path) {
  const p = path.startsWith('/') ? path : `/${path}`
  const configured = normalizeOrigin(import.meta.env.VITE_API_BASE)
  if (configured) return `${configured}/api${p}`
  if (import.meta.env.DEV) return `/api${p}`
  return `${TEST_API_ORIGIN}/api${p}`
}

/** 浏览器实际 fetch 的完整 URL */
export function resolveBrowserRequestUrl(path) {
  const fetchUrl = resolveApiUrl(path)
  if (typeof window !== 'undefined' && fetchUrl.startsWith('/')) {
    return `${window.location.origin}${fetchUrl}`
  }
  return fetchUrl
}

/** 经代理后后端真实地址（便于对照 Network / 服务端日志） */
export function resolveBackendRequestUrl(path) {
  const p = path.startsWith('/') ? path : `/${path}`
  const configured = normalizeOrigin(import.meta.env.VITE_API_BASE)
  if (configured) return `${configured}/api${p}`
  return `${getApiProxyTarget()}/api${p}`
}

/**
 * 调试请求头：写入浏览器请求地址与代理目标
 * @param {string} path API 路径，如 /auth/login
 */
export function apiRequestDebugHeaders(path) {
  const headers = {
    'X-Real-Request-Url': resolveBrowserRequestUrl(path),
    'X-Api-Proxy-Target': getApiProxyTarget(),
    'X-Api-Real-Url': resolveBackendRequestUrl(path),
  }
  if (typeof window !== 'undefined') {
    headers['X-Client-Origin'] = window.location.origin
  }
  return headers
}

export function apiOriginLabel() {
  const configured = normalizeOrigin(import.meta.env.VITE_API_BASE)
  if (configured) return configured
  if (import.meta.env.DEV) return `开发代理 → ${getApiProxyTarget()}`
  return TEST_API_ORIGIN
}
