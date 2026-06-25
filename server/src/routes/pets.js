import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  listPets,
  setActivePet,
  hatchEgg,
  trainPet,
  allocatePetStatPoints,
} from '../services/petService.js';
import { publicUser, getUserById } from '../services/userService.js';
import { getConfig } from '../config.js';

export const petsRouter = Router();

petsRouter.get('/', requireUser, (req, res) => {
  const user = getUserById(req.userId);
  res.json({
    pets: listPets(req.userId),
    activePetId: user.active_pet_id,
    eggs: getConfig().pets.eggTemplates,
  });
});

petsRouter.post('/active', requireUser, (req, res) => {
  try {
    const { petId } = req.body;
    setActivePet(req.userId, petId ?? null);
    res.json({ user: publicUser(getUserById(req.userId)), pets: listPets(req.userId) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

petsRouter.post('/hatch', requireUser, (req, res) => {
  try {
    const { itemId } = req.body;
    const pet = hatchEgg(req.userId, itemId);
    res.json({ pet, user: publicUser(getUserById(req.userId)), pets: listPets(req.userId) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

petsRouter.post('/:petId/train', requireUser, (req, res) => {
  try {
    const pet = trainPet(req.userId, Number(req.params.petId));
    res.json({ pet, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

petsRouter.post('/:petId/allocate', requireUser, (req, res) => {
  try {
    const { deltas } = req.body ?? {};
    const pet = allocatePetStatPoints(req.userId, Number(req.params.petId), deltas ?? {});
    res.json({ pet, pets: listPets(req.userId) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
