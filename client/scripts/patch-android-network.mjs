/**
 * 允许 Android WebView 访问 HTTP API（非 HTTPS 测试服）
 */
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))
const manifestPath = join(__dir, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml')

if (!existsSync(manifestPath)) {
  console.warn('[patch-android-network] 未找到 AndroidManifest，请先 npx cap add android')
  process.exit(0)
}

let xml = readFileSync(manifestPath, 'utf8')
if (xml.includes('usesCleartextTraffic')) {
  console.log('[patch-android-network] 已配置 cleartext')
  process.exit(0)
}

xml = xml.replace(
  /<application([^>]*)>/,
  '<application$1 android:usesCleartextTraffic="true">'
)
writeFileSync(manifestPath, xml)
console.log('[patch-android-network] 已启用 usesCleartextTraffic')
