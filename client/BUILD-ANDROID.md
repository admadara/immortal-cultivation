# Android APK 打包

客户端使用 **Capacitor** 将 Vue 前端打成 Android APK，API 地址在 `.env.android`（默认 `http://175.178.3.12:3000`）。

## 环境要求

1. **Node.js** 18+（已有）
2. **JDK 17+**  
   - 推荐安装 [Android Studio](https://developer.android.com/studio)，自带 JBR，无需单独配 JDK  
   - 或安装 [Eclipse Temurin JDK 17](https://adoptium.net/) 并设置 `JAVA_HOME`
3. **Android SDK**  
   - 安装 Android Studio 后，在 SDK Manager 中安装 **Android SDK Platform 34** 与 **Build-Tools**

首次使用 Android Studio 打开工程时会自动下载 Gradle 依赖：

```bash
cd client
npm run cap:open
```

## 一键打 Debug APK（可直装测试）

```bash
cd client
npm install
npm run build:apk
```

成功产物路径：

```
client/android/app/build/outputs/apk/debug/app-debug.apk
```

## 分步命令

| 命令 | 说明 |
|------|------|
| `npm run build:android` | 仅构建 Web 资源到 `dist/` |
| `npm run cap:sync` | 同步到 `android/` 工程 |
| `npm run cap:open` | 用 Android Studio 打开工程 |
| `npm run build:apk:debug` | Web 构建 + 同步 + Debug APK |
| `npm run build:apk:release` | Release 包（需自行签名配置） |

## 修改 API 地址

编辑 `client/.env.android` 中的 `VITE_API_BASE`，再重新 `npm run build:apk`。

手机需能访问该地址；HTTP 测试服已自动开启 `usesCleartextTraffic`。

## 常见问题

### `JAVA_HOME is not set`

安装 Android Studio 后，在 PowerShell 临时指定：

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd client
npm run build:apk
```

### `SDK location not found`

在 `client/android/local.properties` 写入（路径按本机修改）：

```properties
sdk.dir=C\:\\Users\\你的用户名\\AppData\\Local\\Android\\Sdk
```

### 安装到手机

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```
