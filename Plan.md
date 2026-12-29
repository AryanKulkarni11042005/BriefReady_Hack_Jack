# BriefReady: Round 2 Plan

Team Hack_Jack. This file is the shared agreement. If code and this file disagree, talk first, then fix one of them.

## 1. Goal

A user pastes a client's message. BriefReady sorts it into Confirmed, Unclear and Missing, then gives an editable brief, a checklist, client questions and a mail draft.

The one rule that matters most: **never show a guess as a fact.**

## 2. Who owns what

| Person | Owns | Folder |
|---|---|---|
| Aryan | API contract (section 5), all screens, connecting to the backend, frontend deployment | `frontend/` |
| Aditya | Gemini call, quote check, building the brief, API endpoints | `backend/app/` except `db/` |
| Harshal | Tables, save/load functions, test messages, backend deployment | `backend/app/db/`, `supabase/`, `backend/tests/cases/` |

Each person commits their own work from their own account. Judges may read the commit history and ask anyone to explain their part.

## 3. Tech stack

| Part | Tool |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS (Vercel) |
| Backend | Python, FastAPI, Pydantic (Render) |
| AI | Gemini API, with the Groq API as the backup |
| Database | Supabase PostgreSQL |

## 4. Features in priority order

**Priority 1: must work**
1. Paste a message and show the original beside the results
2. Extract deliverables, features, dates, limits and responsibilities
3. Label each item Confirmed, Unclear or Missing
4. Show the client's exact words for Confirmed and Unclear
5. Quote check
6. Flag vague words
7. Editable brief and checklist, from confirmed items only
8. Prioritised client questions
9. Copy buttons

**Priority 2: reliable and complete**

10. Mail draft, long and short
11. Save, reopen and delete a project
12. Loading, empty and error states
13. "Try an example" button
14. Works on mobile

**Priority 3: only if 1 to 14 work**

15. Basic Project Memory: paste a second message and see what changed

**Not in Round 2:** full Project Memory, Understanding Check, AI Writer, browser extension, Quotation Assistant, user accounts.

## 5. API contract

All requests and responses are JSON. Field names must match exactly.

| Method | Path | Use |
|---|---|---|
| GET | `/health` | Returns `{"status": "ok"}` |
| POST | `/projects/analyse` | Analyse a message and save it |
| GET | `/projects/{id}` | Open a saved project |
| PATCH | `/projects/{id}` | Save the user's edits |
| DELETE | `/projects/{id}` | Delete the project and its data |

### POST /projects/analyse

Request:

```json
{ "message": "Build a modern website for my restaurant quickly. Customers should be able to order food online. I will provide the photos." }
```

Response `200` (a **Project**):

```json
{
  "id": "7d0f2b1e-5a43-4c7e-9a51-3f0c6f0f8a11",
  "saved": true,
  "title": "Restaurant website",
  "original_message": "Build a modern website for my restaurant quickly. Customers should be able to order food online. I will provide the photos.",
  "items": [
    { "id": "i1", "category": "deliverable", "text": "Restaurant website", "status": "confirmed", "quote": "website for my restaurant", "note": null },
    { "id": "i2", "category": "feature", "text": "Customers can order food online", "status": "confirmed", "quote": "Customers should be able to order food online", "note": null },
    { "id": "i3", "category": "responsibility", "text": "Client provides the photos", "status": "confirmed", "quote": "I will provide the photos", "note": null },
    { "id": "i4", "category": "design", "text": "Design style", "status": "unclear", "quote": "modern", "note": "No style or example given" },
    { "id": "i5", "category": "deadline", "text": "Delivery date", "status": "unclear", "quote": "quickly", "note": "No date given" },
    { "id": "i6", "category": "deliverable", "text": "Number of pages", "status": "missing", "quote": null, "note": null },
    { "id": "i7", "category": "feature", "text": "Payment method", "status": "missing", "quote": null, "note": null }
  ],
  "vague_terms": ["modern", "quickly"],
  "brief": {
    "sections": [
      {
        "heading": "Deliverables",
        "lines": [
          { "text": "Restaurant website", "to_be_confirmed": false, "source_item_id": "i1" },
          { "text": "Number of pages: To be confirmed", "to_be_confirmed": true, "source_item_id": "i6" }
        ]
      }
    ]
  },
  "checklist": [
    { "id": "c1", "text": "Restaurant website", "done": false, "source_item_id": "i1" },
    { "id": "c2", "text": "Customers can order food online", "done": false, "source_item_id": "i2" }
  ],
  "questions": [
    { "id": "q1", "priority": 1, "text": "By what date do you need the website?", "source_item_id": "i5" },
    { "id": "q2", "priority": 2, "text": "How many pages do you need?", "source_item_id": "i6" }
  ],
  "mail_draft": {
    "subject": "A few questions before I start",
    "long": "Hi,\n\nThanks for the details. Before I start, could you confirm:\n1. By what date do you need the website?\n2. How many pages do you need?\n\nThank you",
    "short": "Hi! Before I start: 1. By what date do you need the website? 2. How many pages do you need?"
  },
  "created_at": "2026-12-29T05:00:00Z",
  "updated_at": "2026-12-29T05:00:00Z"
}
```

The example is shortened: a real response has a question for every important open item.

**Allowed values**
- `status`: `confirmed`, `unclear`, `missing`
- `category`: `deliverable`, `feature`, `design`, `content`, `deadline`, `budget`, `constraint`, `responsibility`, `other`

**Rules**
- `quote` is the client's exact words for `confirmed` and `unclear`. It is `null` for `missing`.
- `message` is 1 to 10,000 characters after trimming.
- The analysis returns at most 8 questions. After the user's edits, a project can have up to 20. Priority 1 is the most important, with no repeated numbers.
- `source_item_id` is the id of the item that a brief line, checklist entry or question came from. The analysis always fills it. `null` means the user added it: the screen labels it "Added by you" and never shows it as Confirmed.
- If the analysis works but saving fails, still return `200` with `"id": null, "saved": false`, so the user keeps the result.

### GET /projects/{id}

Returns the same Project shape, with `"saved": true`.

### PATCH /projects/{id}

Send only what changed: any of `title`, `brief`, `checklist`, `questions`, `mail_draft`. Each one replaces the old value completely. Returns the full updated Project.

`original_message`, `items` and `vague_terms` can't be edited. They are the evidence.

### DELETE /projects/{id}

Returns `204` with no body.

### Errors

Every error has the same shape:

```json
{ "error": { "code": "AI_BUSY", "message": "The AI service is busy. Please try again in a minute." } }
```

| Status | Code | When |
|---|---|---|
| 400 | `EMPTY_MESSAGE` | Blank message |
| 400 | `MESSAGE_TOO_LONG` | Over 10,000 characters |
| 400 | `INVALID_REQUEST` | Any other bad input |
| 404 | `NOT_FOUND` | No such project |
| 422 | `NO_REQUIREMENTS_FOUND` | The text isn't a project request |
| 429 | `RATE_LIMITED` | Too many requests from one user |
| 502 | `AI_FAILED` | No AI provider gave a usable answer |
| 503 | `AI_BUSY` | Every AI provider is busy or over its quota |
| 500 | `SERVER_ERROR` | Anything else |

## 6. How analysis works

1. Check the message length
2. Gemini returns items and questions in a fixed JSON format
3. Pydantic checks the format
4. **Quote check:** code confirms that each quote exists in the message. An item with an invented quote is removed and logged. It never reaches the user.
5. Code flags vague words from a fixed list
6. Code builds the brief, checklist and mail draft. Gemini does not write these.
7. Save and return

**Backup AI:** Gemini always goes first. If it fails, is busy, times out, or returns invalid output or only invented quotes, Groq analyses the message instead, with the same instruction and the same checks (steps 3 to 6). After a 503 or a timeout, Gemini gets one more try first. "Not a project request" is a valid answer, so it does not cause a switch.

Known limit: the quote check proves the words exist, not that they support the item. That is why the user reviews everything.

## 7. Agreement between backend and database

Aditya calls only these four functions, in `backend/app/db/repository.py`. Harshal writes them. `Project` and `ProjectPatch` are the Pydantic models in `backend/app/models.py`.

```python
def create_project(project: Project) -> Project: ...
def get_project(project_id: str) -> Project | None: ...
def update_project(project_id: str, patch: ProjectPatch) -> Project | None: ...
def delete_project(project_id: str) -> bool: ...
```

They raise `DatabaseError` if the database can't be reached. Until Harshal is done, Aditya uses a fake in-memory version with the same four functions.

## 8. Order of work

1. All three agree on section 5
2. Aditya creates `models.py` first and pushes it, because Harshal needs it
3. Build separately: Aryan with fake data, Aditya with the fake repository, Harshal against a test Supabase project
4. **Connect early**, with only the example message working end to end
5. Deploy that version straight away
6. Finish Priority 1, then Priority 2
7. Run Harshal's test messages and fix problems
8. Let two or three freelancers try it and write down what they say
9. Stop adding features, record a backup demo, submit

## 9. Done means

- [ ] The example message works on the live link
- [ ] No Confirmed item has a quote that isn't in the message
- [ ] A failed AI call shows a clear error, not a blank page
- [ ] Edits are still there after a refresh
- [ ] All test messages have been run and the results written down
- [ ] No keys in GitHub

## 10. Rules to follow

- No code before the official build window opens
- Keys go only in `.env` on the backend. Commit `.env.example`, never `.env`
- Test with made-up client messages, not real ones
- Write down every AI tool and library used, for the disclosure

## 11. Round 2 submission

- [ ] Live link
- [ ] Repository the judges can open
- [ ] Architecture and main technical decisions
- [ ] List of APIs, AI models, tools and libraries
- [ ] Testing or user feedback
- [ ] Each person's contribution

## 12. Still to decide

- Round 2 deadline and build window: [add]
- Do "the three improvements you named" need to show progress in Round 2? [ask organisers]
- Is everyone fine with the stack in section 3?
