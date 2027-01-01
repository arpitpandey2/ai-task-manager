import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';

export function createTaskRoutes(controller) {
  const router = Router();
  router.get('/', controller.list);
  router.get('/:id', controller.get);
  router.post('/', asyncHandler(controller.create));
  router.put('/:id', controller.update);
  router.delete('/:id', controller.remove);
  return router;
}
