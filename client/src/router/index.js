import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router';
import { getToken } from '../api/client.js';
import { isAudioUnlocked } from '../utils/authAssets.js';

const routes = [
  { path: '/', name: 'splash', component: () => import('../views/SplashView.vue') },
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue') },
  { path: '/world', name: 'world', component: () => import('../views/WorldView.vue') },
  { path: '/shop', name: 'shop', component: () => import('../views/ShopView.vue') },
  { path: '/alchemy', redirect: { path: '/home', query: { open: 'alchemy' } } },
  { path: '/cultivation', redirect: { path: '/home', query: { open: 'cultivation' } } },
  { path: '/pets', redirect: { path: '/home', query: { open: 'pets' } } },
  { path: '/combat', redirect: { path: '/home', query: { open: 'combat' } } },
  { path: '/secret-realm', name: 'secret-realm', component: () => import('../views/SecretRealmView.vue') },
  { path: '/demon-tower', name: 'demon-tower', component: () => import('../views/DemonTowerView.vue') },
  { path: '/home', name: 'home', component: () => import('../views/HomeView.vue') },
  { path: '/inventory', redirect: { path: '/home', query: { open: 'warehouse' } } },
  { path: '/equipment', redirect: { path: '/home', query: { open: 'equipment' } } },
  { path: '/market', name: 'market-fair', component: () => import('../views/MarketFairView.vue') },
  { path: '/market-stall', redirect: { path: '/market', query: { open: 'stall' } } },
  { path: '/exchange', redirect: { path: '/market', query: { open: 'exchange' } } },
  { path: '/sect', name: 'sect', component: () => import('../views/SectView.vue') },
];

const router = createRouter({
  history: import.meta.env.VITE_USE_HASH_ROUTER
    ? createWebHashHistory()
    : createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(async (to) => {
  if (to.name === 'splash') return true;

  if (!isAudioUnlocked()) {
    return { name: 'splash' };
  }

  if (to.name === 'login') return true;
  if (!getToken()) return { name: 'login' };
  return true;
});

export default router;
