# AI Task Manager

A task manager for small teams, built with React and Express. Tasks can be managed through the dashboard or by asking an AI assistant to create, update, find or delete them. The assistant can also answer questions about team policies using a local knowledge base.

This project was developed for the Full Stack + Agentic AI assessment. Data is stored in memory as required by the assignment.

![Dashboard](docs/screenshots/dashboard.png)

## Features

- Create, view, edit and delete tasks with status, priority and due dates.
- Search, filter and sort tasks; pagination and dark mode are supported.
- Chat with an assistant that retrieves policy information and performs task operations.
- View supporting documents, relevance scores and tool results in the chat.
- Confirm destructive actions and prevent duplicate requests.
- Responsive dashboard with loading, empty and error states.

## Getting started

Use Node.js 22.12+ (or 20.19+) and npm. Open two terminals from the project root.

**Backend**

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm start
```

On macOS or Linux, use `cp .env.example .env` instead.

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The backend runs on http://localhost:4000.

### LLM configuration

The default provider is Groq, using the model `openai/gpt-oss-120b`. Add your own API key to `backend/.env` and restart the backend.

```env
LLM_API_KEY=
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_MODEL=openai/gpt-oss-120b
KB_THRESHOLD=0.35
```

Any OpenAI-compatible chat completions provider can be configured using the base URL and model. The app still runs without an API key, using the rule-based planner. Never commit the real `.env` file. See [the environment template](backend/.env.example) for the remaining settings.

## Project structure

```
backend/
  knowledge/     Local team policy documents
  src/
    assistant/   Planning, retrieval, tool execution and responses
    controllers/ REST and chat endpoints
    services/    Shared task storage and idempotency
    validation/  Input validation
    middleware/  Error handling
    routes/      API routes
  tests/         Automated tests
  scripts/       Retrieval evaluation and sample requests
frontend/
  src/
    api/         API client
    components/  Dashboard, forms and chat interface
    hooks/       Frontend state and request handling
docs/            Design note, sample requests and screenshots
```

## Assistant workflow

1. The planner interprets the message and proposes a knowledge-base query, tool calls, both or neither.
2. The plan is validated. Retrieval is performed when policy information is needed.
3. Task tools use the same service layer as the REST API. Ambiguous task references are clarified instead of guessed.
4. The response is assembled using tool results for task facts and retrieved documents for policy answers.

The backend derives the actual route (`kb`, `tool`, `both` or `none`) from the evidence and tool calls. The response also includes the evidence, tool results, confirmation state and planner mode.

### Retrieval and relevance

The knowledge base contains seven short documents. TF-IDF with cosine similarity was chosen because it is lightweight and does not require an embedding service. Each sentence is indexed with its document title, and the best matching sentence determines the document score.

A threshold of **0.35** was selected by comparing 12 in-scope and 10 out-of-scope questions. Sentence-level scoring and excluding generic words such as "policy" and "rule" improved the separation.

| Query | Best score | Retrieval |
| --- | ---: | --- |
| Difference between medium and high priority? | 0.758 | Accept |
| When is a task overdue? | 0.561 | Accept |
| Can I reopen a completed task? | 0.437 | Accept |
| What is our password policy? | 0.336 | Reject |
| What is the salary date? | 0.268 | Reject |
| What is our refund policy? | 0.000 | Reject |

The retriever uses at most two documents above the threshold and at least 60% of the best score. A further set of 44 questions returned 18/22 correct in-scope and 21/22 correct out-of-scope decisions, although some of those questions were also used to refine the retrieval.

The threshold is configurable, and results can be reproduced with `npm run threshold`.

### Reliability

- A delete operation requires a separate confirmation tied to a pending action. The action expires after five minutes.
- An idempotency key prevents repeated writes, including concurrent requests. Reusing a key with different inputs returns HTTP 409.
- LLM requests have a five-second timeout, one retry with backoff, and a circuit breaker. If the provider fails, planning falls back to rules.
- Tool failures return explicit errors. Reads may be retried once; writes are not automatically retried.
- Setting `FORCE_TOOL_FAILURE=true` in the backend environment allows tool failures to be demonstrated.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/tasks` | List, search and filter tasks |
| GET | `/api/tasks/:id` | View a task |
| POST | `/api/tasks` | Create a task |
| PUT | `/api/tasks/:id` | Update a task |
| DELETE | `/api/tasks/:id` | Delete a task |
| POST | `/api/assistant/chat` | Send a message or confirm an action |

Swagger: http://localhost:4000/api/docs

[OpenAPI specification](backend/openapi.json) · [Sample requests and responses](docs/sample-requests.md) · [System design note](docs/design-note.md)

## Testing

Run from the backend directory:

```bash
npm test
npm run threshold
npm run samples
```

The automated suite covers CRUD, routing, relevance, invalid input, confirmation, duplicate protection and LLM failure handling. All 25 tests passed locally. The frontend production build also passed (`npm run build`). The automated tests use mocked LLM responses rather than a live API.

## Assumptions and trade-offs

- Tasks, pending confirmations and idempotency records reset when the backend restarts. No database or authentication is included.
- The assistant handles each message independently. It asks for clarification when a task reference is unclear.
- The rule-based fallback supports common English requests; less common phrasing may need the LLM.
- Due dates this week include overdue tasks. The UI identifies overdue work.
- The chosen retrieval method is lexical, so synonyms can be missed and unrelated questions can occasionally score above the threshold. For example, a question about today's date scores 0.431; the rule-based answer may be irrelevant. Embeddings or a reranking stage could improve this.
- Streaming responses were not implemented. Screenshots are included in place of a demo video.

## AI assistance

Claude was used as a coding assistant for implementation and documentation. I ran the project, manually tested the assistant, and verified the automated tests and frontend build locally.
