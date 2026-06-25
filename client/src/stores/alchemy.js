import { defineStore } from 'pinia';
import { api } from '../api/client.js';
import { useUserStore } from './user.js';

const AUTO_MS = 3000;

export const useAlchemyStore = defineStore('alchemy', {
  state: () => ({
    session: null,
    autoTick: false,
    lastEvents: [],
    result: null,
    pillItem: null,
    craftBonuses: null,
    _autoTimer: null,
  }),
  actions: {
    stopAuto() {
      if (this._autoTimer) {
        clearInterval(this._autoTimer);
        this._autoTimer = null;
      }
      this.autoTick = false;
    },

    startAuto() {
      this.stopAuto();
      if (!this.session || this.session.status !== 'active') return;
      this.autoTick = true;
      this._autoTimer = setInterval(() => {
        this.tick().catch(() => {});
      }, AUTO_MS);
    },

    async loadSession() {
      try {
        const { session } = await api.alchemySession();
        this.session = session;
        if (session?.status === 'active') {
          await api.alchemyAutoTick(session.id).catch(() => {});
          this.startAuto();
        }
      } catch {
        this.session = null;
        this.stopAuto();
      }
    },

    async start(cauldronItemId, pillFireItemId) {
      const { session } = await api.alchemyStart(cauldronItemId, pillFireItemId);
      this.session = session;
      this.result = null;
      this.pillItem = null;
      this.craftBonuses = null;
      await api.alchemyAutoTick(session.id).catch(() => {});
      await useUserStore().refresh();
      this.startAuto();
    },

    async addHerb(itemId) {
      if (!this.session) return;
      const { session } = await api.alchemyAddHerb(this.session.id, itemId);
      this.session = session;
      await useUserStore().refresh();
    },

    async tick() {
      if (!this.session || this.session.status !== 'active') {
        this.stopAuto();
        return;
      }
      const data = await api.alchemyTick(this.session.id);
      this.session = data.session;
      this.lastEvents = data.events || [];
      if (data.returns) await useUserStore().refresh();
      if (this.session?.status === 'exploded') {
        this.stopAuto();
        await this.loadSession();
        this.clear();
      }
    },

    async enableAutoTick() {
      if (!this.session) return;
      await api.alchemyAutoTick(this.session.id);
      this.startAuto();
    },

    async consolidate() {
      if (!this.session) return;
      this.stopAuto();
      const data = await api.alchemyConsolidate(this.session.id);
      this.result = data.result;
      this.pillItem = data.pillItem;
      this.craftBonuses =
        data.result?.craftBonuses ?? data.pillItem?.meta?.craftBonuses ?? null;
      this.session = data.session;
      await useUserStore().refresh();
    },

    clear() {
      this.stopAuto();
      this.session = null;
      this.result = null;
      this.pillItem = null;
      this.craftBonuses = null;
      this.lastEvents = [];
    },
  },
});
