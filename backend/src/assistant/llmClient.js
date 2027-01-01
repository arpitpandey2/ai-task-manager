const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const BREAKER_FAILURES = 3;
const BREAKER_PAUSE_MS = 30_000;

// Client for any OpenAI-compatible chat endpoint. Timeouts, retries with backoff and a
// circuit breaker live here, so the rest of the code only sees "answer" or "error".
export function createLlmClient({ apiKey, baseUrl, model, timeoutMs, maxRetries }) {
  let failures = 0;
  let pausedUntil = 0;

  async function attempt(messages, json) {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model, messages, temperature: 0,
        ...(json && { response_format: { type: 'json_object' } }),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const error = new Error(`LLM returned HTTP ${response.status}`);
      error.retryable = response.status === 429 || response.status >= 500;
      throw error;
    }
    const content = (await response.json()).choices?.[0]?.message?.content;
    if (!content) throw new Error('LLM returned an empty answer');
    return content;
  }

  return {
    enabled: Boolean(apiKey),
    async complete(system, user, { json = false } = {}) {
      if (Date.now() < pausedUntil) throw new Error('LLM paused after repeated failures');
      const messages = [{ role: 'system', content: system }, { role: 'user', content: user }];
      for (let tries = 0; ; tries++) {
        try {
          const content = await attempt(messages, json);
          failures = 0;
          return content;
        } catch (error) {
          // Safe to retry: this call only produces text. It cannot change a task.
          if (error.retryable !== false && tries < maxRetries) {
            await sleep(250 * 2 ** tries + Math.random() * 150);
            continue;
          }
          if (++failures >= BREAKER_FAILURES) { pausedUntil = Date.now() + BREAKER_PAUSE_MS; failures = 0; }
          throw error;
        }
      }
    },
  };
}
