# AI task manager

A small team task manager with two ways in: a normal React dashboard, and an assistant that answers policy questions from a local knowledge base and changes tasks through tools. Both use the same backend service. Data lives in memory and resets when the backend restarts.

![Dashboard and assistant](docs/screenshots/dashboard.png)

## Run it

You need Node.js 22.12 or newer (20.19+ also works). Use two terminals.

**Backend**, on http://localhost:4000

```
cd backend
npm install
cp .env.example .env
npm start
```

**Frontend**, on http://localhost:5173

```
cd frontend
npm install
npm run dev
```

In Windows Command Prompt, use `copy` instead of `cp`. PowerShell accepts `cp`.

Other commands, all in `backend/`:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the automated tests. They never call a real LLM. |
| `npm run samples` | Runs the 8 required cases, prints pass or fail, rewrites `docs/sample-requests.md` |
| `npm run threshold` | Prints retrieval scores for in-scope and out-of-scope questions |

API documentation (Swagger) is at http://localhost:4000/api/docs while the backend runs. The source is `backend/openapi.json`.

## LLM setup

The client works with any provider that has an OpenAI-compatible `/chat/completions` endpoint. The default is **Groq** with **`openai/gpt-oss-120b`**.

1. Create a key in the provider's console.
2. In `backend/.env`, set `LLM_API_KEY`.
3. Restart the backend.

To change provider, also set `LLM_BASE_URL` and `LLM_MODEL`. Providers retire models, so check the model name if calls fail.

**Without a key the app still works.** It uses a rule-based planner, which is also the fallback when the LLM is slow or down. Every response says which one ran: `"mode": "llm"` or `"mode": "rules"`.

All settings are described in `backend/.env.example`.

## How the assistant works

```
message -> 1. plan -> 2. retrieve (if the plan needs it) -> 3. run tools (if the plan needs them) -> 4. answer
             LLM         code                                  code                                 code + LLM
```

1. **Plan.** The LLM turns the message into JSON: a knowledge-base query, a list of tool calls, both or neither. It sees only the user's message, never stored tasks. `checkPlan` then removes any id, date or priority the user did not write.
2. **Retrieve.** TF-IDF search with a threshold. If nothing passes, the answering LLM is never called.
3. **Act.** Tools call the same `taskService` as the REST API. A phrase like "the login task" must match exactly one real task, otherwise the assistant asks.
4. **Answer.** Code writes every sentence about tasks from tool results. The LLM only words the policy part, using only the retrieved documents.

`route` is worked out from what actually happened (evidence used, tools called). The model does not report it.

```
backend/src
  routes/ controllers/ services/ middleware/ validation/   Part A
  assistant/
    assistantService.js   the four steps above, and confirmations
    llmPlanner.js         LLM plan and its checks
    rulePlanner.js        the same plan from patterns (fallback)
    retriever.js          TF-IDF and threshold
    tools.js              the 5 tools, thin wrappers over taskService
    pendingActions.js     deletes waiting for confirmation
    llmClient.js          timeout, retry, backoff, circuit breaker
    prompts.js            both system instructions
    answers.js            sentences built from tool results
backend/knowledge/        7 policy documents
frontend/src
  api/  hooks/  components/  utils/
```

## Retrieval

Each sentence of each document is indexed with its document title. A question is scored against every sentence using TF-IDF weights and cosine similarity, and a document's score is its best sentence.

**Why TF-IDF?** The knowledge base has 7 short documents. TF-IDF needs no embedding service, runs in well under a millisecond, and every score can be explained by hand. Cosine scores fall between 0 and 1, so one fixed threshold makes sense. BM25 scores have no upper limit, which makes a threshold harder to choose.

A word that appears in no document gets the highest weight. In a question about something unknown, that word pulls the score down.

### How the threshold was chosen

The threshold is **0.35**. I wrote 12 questions the documents answer and 10 they do not, then looked for the gap.

| Question | Best score | Result |
| --- | --- | --- |
| What is the difference between medium and high priority? | 0.758 | answered |
| When is a task overdue? | 0.561 | answered |
| Can I reopen a completed task? | 0.437 (lowest valid question) | answered |
| **Threshold** | **0.35** | |
| What is our password policy? | 0.336 (highest invalid question) | declined |
| What is the salary date? | 0.268 | declined |
| What is our refund policy? | 0.000 | declined |
| What is the weather in Delhi? | 0.000 | declined |

What I changed along the way:

- Scoring whole documents left almost no gap (lowest valid 0.264, highest invalid 0.220), and it failed 5 of 12 new questions. Scoring sentences opened the gap.
- "Policy" and "rule" are ignored, because they matched "refund policy" to the deletion policy without saying anything about the topic.

I then used 44 more questions to check the result. Twelve of each kind also guided the two changes above; the last ten of each kind were completely new. Overall, 18 of 22 valid questions passed and 21 of 22 invalid ones were declined. The misses are listed under Limits. Run `npm run threshold` to see every score.

A document must also score at least 60% of the best match, and at most two are used.

## Safety

- **Deleting** needs a second request with the `pendingActionId`. The task id is fixed when the action is created. It expires after 5 minutes and runs once.
- **Duplicates.** Send `requestId` in the body or an `Idempotency-Key` header. The same key returns the first result, including when both requests arrive together. The same key with different content returns 409. The frontend always sends one.
- **Tool failures.** Set `FORCE_TOOL_FAILURE=true`, or a tool name such as `create_task`, and restart. Reads are retried once. Writes are never retried automatically.
- **LLM failures.** 5 second timeout and one retry with backoff. After 3 failed calls in a row the LLM is skipped for 30 seconds.

## Assumptions and trade-offs

- The rule planner understands common English phrasings only. Unusual requests need the LLM.
- Every message stands alone. The assistant does not remember earlier ones, so "delete it" gets a question back.
- "Due this week" means due before next Monday, so it includes overdue tasks. They are marked as overdue.
- If the user gives no description, the assistant stores the original request as the description.
- `PUT` accepts a partial body, because the edit form and the assistant both change single fields.
- Sorting and pagination run in the browser. A larger list would need them on the server.
- `list_tasks` has one argument beyond the brief: `overdue`.
- Restarting the backend clears tasks, idempotency keys and pending deletes. With more than one server they would need shared storage.
- There is no sign-in, so `createdBy` is only `user` or `assistant`.

### Limits

- TF-IDF matches words, not meaning. "What should I do if a task is late?" is declined because the documents say "overdue". Embeddings would fix this.
- "What is the date today?" scores 0.431 because of "due date" and "today". With an LLM, the answering step can still decline it. The rule-based mode shows an unhelpful policy sentence.

### Not done

- Streaming responses.
- A demo video. Screenshots are in `docs/screenshots/`.

## AI tools

This project was built with an AI coding assistant (Claude).
