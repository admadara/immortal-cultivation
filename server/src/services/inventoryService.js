import { getUserById } from './userService.js';
import { getEquippedMap } from './equipmentService.js';
import { getItem, deleteItem, listInventory } from './itemService.js';

export function discardInventoryItem(userId, itemId) {
  const item = getItem(itemId, userId);
  if (!item) throw new Error('ITEM_NOT_FOUND');

  const user = getUserById(userId);
  const equipped = getEquippedMap(user);
  for (const eid of Object.values(equipped)) {
    if (Number(eid) === Number(itemId)) throw new Error('ITEM_EQUIPPED');
  }

  deleteItem(itemId, userId);
  return { items: listInventory(userId) };
}
