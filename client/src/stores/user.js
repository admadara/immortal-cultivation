import { defineStore } from 'pinia';
import { api, setAuth, clearAuth, getToken } from '../api/client.js';
import { useChatStore } from './chat.js';
import { useToastStore } from './toast.js';

export const useUserStore = defineStore('user', {
  state: () => ({
    user: null,
    inventory: [],
    loading: false,
  }),
  getters: {
    isLoggedIn: (s) => !!s.user,
    herbs: (s) => s.inventory.filter((i) => i.type === '药草'),
    spiritSeeds: (s) => s.inventory.filter((i) => i.type === '灵种'),
    cauldrons: (s) => s.inventory.filter((i) => i.type === '药鼎'),
    fires: (s) => s.inventory.filter((i) => i.type === '丹火'),
    pills: (s) => s.inventory.filter((i) => i.type === '丹药'),
    recipes: (s) => s.inventory.filter((i) => i.type === '丹方'),
    wastePills: (s) =>
      s.inventory.filter(
        (i) => i.type === '丹药' && (i.templateId === 'pill_000' || i.meta?.isWaste)
      ),
  },
  actions: {
    applyAuthPayload(data) {
      setAuth(data.user.id, data.token);
      this.user = data.user;
    },
    async register(username, password) {
      const data = await api.register(username, password);
      this.applyAuthPayload(data);
      await this.refresh();
    },
    async login(username, password) {
      const data = await api.login(username, password);
      this.applyAuthPayload(data);
      await this.refresh();
    },
    async restore() {
      if (!getToken()) return;
      try {
        await this.refresh();
      } catch {
        this.logout();
      }
    },
    async refresh() {
      this.loading = true;
      try {
        const data = await api.me();
        this.user = data.user;
        this.inventory = Array.isArray(data.inventory) ? data.inventory : [];
      } finally {
        this.loading = false;
      }
    },
    async logout() {
      try {
        await api.logout();
      } catch {
        /* ignore */
      }
      this.user = null;
      this.inventory = [];
      clearAuth();
      useChatStore().resetOnLogout();
      useToastStore().resetOnLogout();
    },
    async recycleWaste(itemId) {
      const data = await api.recycleWaste(itemId);
      this.user = data.user;
      await this.refresh();
      return data;
    },
  },
});
