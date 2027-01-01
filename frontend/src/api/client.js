const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK', details = [] } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Every request goes through here, so errors always have the same shape.
export async function request(path, { method = 'GET', body, idempotencyKey } = {}) {
  let response;
  try {
    response = await fetch(BASE_URL + path, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check that the backend is running, then try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error?.message || `The server returned an error (${response.status}).`, {
      status: response.status, code: data?.error?.code, details: data?.error?.details,
    });
  }
  return data;
}

export const newKey = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
