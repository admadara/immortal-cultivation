import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'
import App from './App.vue'
import { publicAssetUrl } from './utils/publicAsset.js'
import './style.css'

document.documentElement.style.setProperty(
  '--cursor-xiuxian',
  `url(${publicAssetUrl('/assets/ui/cursor/cursor-xiuxian.png')}) 5 3, auto`
)

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
