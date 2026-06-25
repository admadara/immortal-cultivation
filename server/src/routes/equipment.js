import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  listEquippedDetails,
  equipItem,
  unequipSlot,
  getEquippedMap,
  getEquipmentTemplate,
} from '../services/equipmentService.js';
import { publicUser, getUserById } from '../services/userService.js';
import { listInventory } from '../services/itemService.js';
import { listUserSpells } from '../services/spellService.js';
import { getConfig } from '../config.js';

export const equipmentRouter = Router();

equipmentRouter.get('/overview', requireUser, (req, res) => {
  const user = getUserById(req.userId);
  const equipped = getEquippedMap(user);
  const inventory = listInventory(req.userId).map((item) => ({
    ...item,
    equippedSlot: Object.entries(equipped).find(([, id]) => id === item.id)?.[0] ?? null,
  }));
  res.json({
    ...listEquippedDetails(req.userId),
    templates: getConfig().equipment.templates,
    acquireSources: getConfig().equipment.acquireNote,
    inventory: inventory
      .filter((i) => i.type === '装备')
      .map((item) => {
        const tpl = getEquipmentTemplate(item.meta?.equipmentId ?? item.templateId)
        return {
          ...item,
          minRealm: tpl?.minRealm ?? null,
          slot: tpl?.slot ?? item.meta?.slot,
        }
      }),
    spells: listUserSpells(req.userId),
    user: publicUser(user),
  });
});

equipmentRouter.post('/equip', requireUser, (req, res) => {
  try {
    const { itemId } = req.body;
    const detail = equipItem(req.userId, itemId);
    res.json({ ...detail, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

equipmentRouter.post('/unequip', requireUser, (req, res) => {
  try {
    const { slotId } = req.body;
    const detail = unequipSlot(req.userId, slotId);
    res.json({ ...detail, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
