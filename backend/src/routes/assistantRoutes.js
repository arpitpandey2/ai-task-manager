import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';

export function createAssistantRoutes(controller) {
  const router = Router();
  router.post('/chat', asyncHandler(controller.chat));
  return router;
}
