# Sample requests

Real requests and responses, written by `npm run samples` in `backend/` on 2026-12-31. Each case starts a fresh server with the example tasks.

**No LLM key was set for this run**, so every response shows `"mode": "rules"` (the built-in fallback planner). Set `LLM_API_KEY` in `backend/.env` and run `npm run samples` again to record LLM responses.

All requests are `POST /api/assistant/chat`.

## 1. Knowledge-base question

Result: pass

Request

```json
{
  "message": "What is the difference between medium and high priority?"
}
```

Response (HTTP 200)

```json
{
  "requestId": "60fd32ae-67d3-4a37-900b-496322f62d8f",
  "answer": "High priority means the problem blocks users or the team right now, so work on it starts the same day. Medium priority means the work matters and is planned for the current week, but nobody is blocked while it waits.",
  "route": "kb",
  "evidence": [
    {
      "documentId": "priority-definitions",
      "title": "Priority definitions",
      "score": 0.758,
      "snippet": "High priority means the problem blocks users or the team right now, so work on it starts the same day. Medium priority means the work matters and is planned for the current week, but nobody is blocked while it waits."
    }
  ],
  "toolCalls": [],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": false,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

## 2. Tool question

Result: pass

Request

```json
{
  "message": "Show my high priority tasks"
}
```

Response (HTTP 200)

```json
{
  "requestId": "d547bd1f-7e1a-48b7-888d-514683082fe9",
  "answer": "I found 2 tasks:\n#1 Fix login page crash on Safari: high priority, in progress, due 2026-12-31\n#4 Renew SSL certificate: high priority, pending, due 2026-12-29 (overdue)",
  "route": "tool",
  "evidence": [],
  "toolCalls": [
    {
      "name": "list_tasks",
      "arguments": {
        "priority": "high"
      },
      "status": "ok",
      "result": [
        {
          "id": "1",
          "title": "Fix login page crash on Safari",
          "description": "The page goes blank after tapping Sign in on iOS Safari. Reported by two customers.",
          "status": "in_progress",
          "priority": "high",
          "dueDate": "2026-12-31",
          "createdBy": "user",
          "createdAt": "2026-12-31T13:14:48.900Z",
          "updatedAt": "2026-12-31T13:14:48.900Z"
        },
        {
          "id": "4",
          "title": "Renew SSL certificate",
          "description": "The staging certificate has expired. Renew it and note the new expiry date.",
          "status": "pending",
          "priority": "high",
          "dueDate": "2026-12-29",
          "createdBy": "user",
          "createdAt": "2026-12-31T13:14:48.900Z",
          "updatedAt": "2026-12-31T13:14:48.900Z"
        }
      ]
    }
  ],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": false,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

## 3. Policy plus action

Result: pass

Request

```json
{
  "message": "Create a task to fix the login bug and tell me what priority it should be",
  "requestId": "sample-3"
}
```

Response (HTTP 200)

```json
{
  "requestId": "4423c8b3-2149-47ac-9647-a14be7d2d0bc",
  "answer": "Created #7 Fix the login bug: high priority, pending, no due date.\n\nPriority is high because the policy lists \"login\" as a signal for high priority.",
  "route": "both",
  "evidence": [
    {
      "documentId": "priority-definitions",
      "title": "Priority definitions",
      "score": 0.979,
      "snippet": "Every task has one priority: low, medium or high. Low priority means a nice-to-have improvement that can wait until there is spare time."
    }
  ],
  "toolCalls": [
    {
      "name": "create_task",
      "arguments": {
        "title": "Fix the login bug",
        "description": "Added by the assistant from the request: \"Create a task to fix the login bug and tell me what priority it should be\"",
        "priority": "high"
      },
      "status": "ok",
      "result": {
        "id": "7",
        "title": "Fix the login bug",
        "description": "Added by the assistant from the request: \"Create a task to fix the login bug and tell me what priority it should be\"",
        "status": "pending",
        "priority": "high",
        "dueDate": null,
        "createdBy": "assistant",
        "createdAt": "2026-12-31T13:14:48.923Z",
        "updatedAt": "2026-12-31T13:14:48.923Z"
      }
    }
  ],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": true,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

## 4. Outside the knowledge base

Result: pass

Request

```json
{
  "message": "What is the weather in Delhi?"
}
```

Response (HTTP 200)

```json
{
  "requestId": "a737006e-177e-4649-91bd-e2c13254fe56",
  "answer": "I can't verify that. It isn't covered by the team's knowledge base, and it isn't something I can look up in the task list.",
  "route": "none",
  "evidence": [],
  "toolCalls": [],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": false,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

Request

```json
{
  "message": "What is our refund policy?"
}
```

Response (HTTP 200)

```json
{
  "requestId": "22f3ac0a-35dd-41ac-969f-abac263c996f",
  "answer": "I can't verify that. It isn't covered by the team's knowledge base, and it isn't something I can look up in the task list.",
  "route": "none",
  "evidence": [],
  "toolCalls": [],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": false,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

## 5. Invalid or missing id

Result: pass

Request

```json
{
  "message": "Delete task 9999"
}
```

Response (HTTP 200)

```json
{
  "requestId": "b85b21c9-ea30-4918-a95b-5cfe96681e1d",
  "answer": "Task 9999 does not exist. Check the id in the task list and try again with a valid one.",
  "route": "tool",
  "evidence": [],
  "toolCalls": [
    {
      "name": "get_task",
      "arguments": {
        "id": "9999"
      },
      "status": "error",
      "error": {
        "code": "TASK_NOT_FOUND",
        "message": "Task 9999 does not exist.",
        "retryable": false
      }
    }
  ],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": false,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

Request

```json
{
  "message": "Update the task"
}
```

Response (HTTP 200)

```json
{
  "requestId": "2188563b-2583-4437-b74d-811e9bdf2835",
  "answer": "Which task should I update? Give me a valid task id, for example \"update task 3\".",
  "route": "none",
  "evidence": [],
  "toolCalls": [],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": false,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

## 6. Simulated tool failure (FORCE_TOOL_FAILURE=true)

Result: pass

Request

```json
{
  "message": "Show my high priority tasks"
}
```

Response (HTTP 200)

```json
{
  "requestId": "eaae91eb-3608-4ffd-a3ab-bf00d6bc3e39",
  "answer": "I couldn't look up your tasks because the task service failed. I won't guess what it would have said. Please try again.",
  "route": "tool",
  "evidence": [],
  "toolCalls": [
    {
      "name": "list_tasks",
      "arguments": {
        "priority": "high"
      },
      "status": "error",
      "error": {
        "code": "TOOL_UNAVAILABLE",
        "message": "The task service is not responding.",
        "retryable": true
      }
    }
  ],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": false,
  "retryable": true,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

## 7. Destructive action

Result: pass

Request

```json
{
  "message": "Delete task 3"
}
```

Response (HTTP 200)

```json
{
  "requestId": "ed3614ad-d8d4-4f0b-9c54-94fa569df309",
  "answer": "This will permanently delete #3 Update onboarding guide. Do you want to go ahead?",
  "route": "tool",
  "evidence": [],
  "toolCalls": [
    {
      "name": "get_task",
      "arguments": {
        "id": "3"
      },
      "status": "ok",
      "result": {
        "id": "3",
        "title": "Update onboarding guide",
        "description": "Replace the old screenshots and add the new workspace step.",
        "status": "pending",
        "priority": "low",
        "dueDate": "2027-01-12",
        "createdBy": "user",
        "createdAt": "2026-12-31T13:14:49.064Z",
        "updatedAt": "2026-12-31T13:14:49.064Z"
      }
    },
    {
      "name": "delete_task",
      "arguments": {
        "id": "3"
      },
      "status": "pending_confirmation"
    }
  ],
  "needsConfirmation": true,
  "pendingAction": {
    "id": "d5c32967-af74-435b-a044-91f25963906c",
    "summary": "Delete #3 Update onboarding guide",
    "expiresAt": "2026-12-31T13:19:49.071Z"
  },
  "tasksChanged": false,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

Request

```json
{
  "message": "",
  "confirm": true,
  "pendingActionId": "d5c32967-af74-435b-a044-91f25963906c"
}
```

Response (HTTP 200)

```json
{
  "requestId": "d38e0679-4020-456c-b8dd-6604ff5aadce",
  "answer": "Deleted #3 Update onboarding guide.",
  "route": "tool",
  "evidence": [],
  "toolCalls": [
    {
      "name": "delete_task",
      "arguments": {
        "id": "3"
      },
      "status": "ok",
      "result": {
        "id": "3",
        "title": "Update onboarding guide",
        "description": "Replace the old screenshots and add the new workspace step.",
        "status": "pending",
        "priority": "low",
        "dueDate": "2027-01-12",
        "createdBy": "user",
        "createdAt": "2026-12-31T13:14:49.064Z",
        "updatedAt": "2026-12-31T13:14:49.064Z"
      }
    }
  ],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": true,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

## 8. Duplicate request

Result: pass

Request

```json
{
  "message": "Create a task to call the vendor",
  "requestId": "sample-8"
}
```

Response (HTTP 200)

```json
{
  "requestId": "cc722feb-bbda-49bb-8770-5e1f4b070f46",
  "answer": "Created #7 Call the vendor: medium priority, pending, no due date.",
  "route": "tool",
  "evidence": [],
  "toolCalls": [
    {
      "name": "create_task",
      "arguments": {
        "title": "Call the vendor",
        "description": "Added by the assistant from the request: \"Create a task to call the vendor\""
      },
      "status": "ok",
      "result": {
        "id": "7",
        "title": "Call the vendor",
        "description": "Added by the assistant from the request: \"Create a task to call the vendor\"",
        "status": "pending",
        "priority": "medium",
        "dueDate": null,
        "createdBy": "assistant",
        "createdAt": "2026-12-31T13:14:49.084Z",
        "updatedAt": "2026-12-31T13:14:49.084Z"
      }
    }
  ],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": true,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": false
}
```

Request

```json
{
  "message": "Create a task to call the vendor",
  "requestId": "sample-8"
}
```

Response (HTTP 200)

```json
{
  "requestId": "cc722feb-bbda-49bb-8770-5e1f4b070f46",
  "answer": "Created #7 Call the vendor: medium priority, pending, no due date.",
  "route": "tool",
  "evidence": [],
  "toolCalls": [
    {
      "name": "create_task",
      "arguments": {
        "title": "Call the vendor",
        "description": "Added by the assistant from the request: \"Create a task to call the vendor\""
      },
      "status": "ok",
      "result": {
        "id": "7",
        "title": "Call the vendor",
        "description": "Added by the assistant from the request: \"Create a task to call the vendor\"",
        "status": "pending",
        "priority": "medium",
        "dueDate": null,
        "createdBy": "assistant",
        "createdAt": "2026-12-31T13:14:49.084Z",
        "updatedAt": "2026-12-31T13:14:49.084Z"
      }
    }
  ],
  "needsConfirmation": false,
  "pendingAction": null,
  "tasksChanged": true,
  "retryable": false,
  "mode": "rules",
  "llmUnavailable": false,
  "replayed": true
}
```
