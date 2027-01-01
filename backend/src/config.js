import 'dotenv/config';

const number = (value, fallback) => {
  const parsed = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(parsed) ? parsed : fallback;
};

// Every environment variable is read here and nowhere else.
export function loadConfig(env = process.env) {
  return {
    port: number(env.PORT, 4000),
    corsOrigins: (env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
    timezone: env.APP_TIMEZONE || 'Asia/Kolkata',
    seedTasks: env.SEED_TASKS !== 'false',
    kbThreshold: number(env.KB_THRESHOLD, 0.35),
    forceToolFailure: env.FORCE_TOOL_FAILURE || 'false',
    pendingActionTtlMs: 5 * 60 * 1000,
    idempotencyTtlMs: 10 * 60 * 1000,
    llm: {
      apiKey: env.LLM_API_KEY || '',
      baseUrl: (env.LLM_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, ''),
      model: env.LLM_MODEL || 'openai/gpt-oss-120b',
      timeoutMs: number(env.LLM_TIMEOUT_MS, 5000),
      maxRetries: number(env.LLM_MAX_RETRIES, 1),
    },
  };
}
