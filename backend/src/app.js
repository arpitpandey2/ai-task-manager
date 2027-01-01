import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { createTaskService } from './services/taskService.js';
import { createIdempotencyStore } from './services/idempotencyStore.js';
import { seedTasks } from './services/seed.js';
import { createTaskController } from './controllers/taskController.js';
import { createAssistantController } from './controllers/assistantController.js';
import { createTaskRoutes } from './routes/taskRoutes.js';
import { createAssistantRoutes } from './routes/assistantRoutes.js';
import { createAssistantService } from './assistant/assistantService.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const openapi = JSON.parse(fs.readFileSync(new URL('../openapi.json', import.meta.url), 'utf8'));

// Builds a complete app with its own in-memory state, so each test gets a fresh one.
export function createApp(config, { logger = (entry) => console.log(JSON.stringify(entry)) } = {}) {
  const taskService = createTaskService({ timezone: config.timezone });
  if (config.seedTasks) seedTasks(taskService);

  // REST and assistant both receive this same taskService.
  const assistantService = createAssistantService({ taskService, config, logger });
  const newStore = () => createIdempotencyStore({ ttlMs: config.idempotencyTtlMs });

  const app = express();
  app.use(cors({ origin: config.corsOrigins, exposedHeaders: ['Idempotent-Replay'] }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok', llmConfigured: Boolean(config.llm.apiKey) }));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
  app.use('/api/tasks', createTaskRoutes(createTaskController(taskService, newStore())));
  app.use('/api/assistant', createAssistantRoutes(createAssistantController(assistantService, newStore())));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
