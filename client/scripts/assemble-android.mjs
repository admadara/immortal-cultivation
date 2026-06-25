/**
 * 组装 Android APK（Debug / Release）
 * 用法: node scripts/assemble-android.mjs [debug|release]
 */
import { spawnSync } from 'child_process'
import { existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))
const clientRoot = join(__dir, '..')
const androidDir = join(clientRoot, 'android')
const variant = (process.argv[2] || 'debug').toLowerCase() === 'release' ? 'Release' : 'Debug'
const task = variant === 'Release' ? 'assembleRelease' : 'assembleDebug'

function findJavaHome() {
  if (process.env.JAVA_HOME && existsSync(process.env.JAVA_HOME)) {
    return process.env.JAVA_HOME
  }
  const candidates = [
    join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Android', 'Android Studio', 'jbr'),
    join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Android', 'Android Studio', 'jre'),
    join(process.env['LOCALAPPDATA'] || '', 'Programs', 'Android', 'Android Studio', 'jbr'),
  ]
  for (const p of candidates) {
    if (existsSync(join(p, 'bin', 'java.exe'))) return p
  }
  return null
}

const javaHome = findJavaHome()
if (!javaHome) {
  console.error(`
[assemble-android] 未找到 Java（JAVA_HOME）。

请先安装其一：
  1. Android Studio（推荐）— 自带 JBR
  2. JDK 17+ — 并设置环境变量 JAVA_HOME

安装 Android Studio 后一般路径：
  C:\\Program Files\\Android\\Android Studio\\jbr

然后重新执行：
  cd client
  npm run build:apk
`)
  process.exit(1)
}

const gradlew = join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')
if (!existsSync(gradlew)) {
  console.error('[assemble-android] 未找到 android 工程，请先执行: npx cap add android')
  process.exit(1)
}

console.log(`[assemble-android] JAVA_HOME=${javaHome}`)
console.log(`[assemble-android] ${task} ...`)

const env = { ...process.env, JAVA_HOME: javaHome }
const r = spawnSync(gradlew, [task], { cwd: androidDir, env, stdio: 'inherit', shell: true })

if (r.status !== 0) process.exit(r.status ?? 1)

const apkDir = join(
  androidDir,
  'app',
  'build',
  'outputs',
  'apk',
  variant.toLowerCase()
)
const apkName = variant === 'Release' ? 'app-release-unsigned.apk' : 'app-debug.apk'
const apkPath = join(apkDir, apkName)
console.log(`
[assemble-android] 完成
APK: ${apkPath}
`)
