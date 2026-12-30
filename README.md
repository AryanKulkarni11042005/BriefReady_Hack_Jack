# BriefReady by Hack_Jack

Paste a client's message and see what is confirmed, what is unclear and what is missing.

## The problem

Clients often describe a project in a short, loose message: "Build a modern website for my restaurant quickly." It is easy to start work on guesses. What does "modern" mean? When is "quickly"? How many pages?

BriefReady is for freelancers who get requests like this. It helps them see what the client really said and what to ask before they start.

## What it does

- Sorts a client's message into Confirmed, Unclear and Missing points
- Reads voice notes, `.pdf` (text PDFs), `.txt` and `.eml` files via `POST /import`, so you can check the text before analysing
- Shows the client's exact words for every Confirmed and Unclear point, highlighted in the original message
- Builds a brief and a checklist that you can edit
- Suggests questions for the client, most important first
- Writes a message to the client, in a long and a short version
- Labels lines in the brief and checklist, such as "Confirmed", "To be confirmed", "Edited by you" or "Added by you"
- Saves your changes automatically, and lets you reopen or delete a project
- Copies the brief, the questions or the message as plain text
- Works on phones, with light and dark mode

## How it works

1. You paste the client's message and choose Analyse.
2. The backend sends the message to Gemini. If Gemini fails, it asks Groq instead.
3. The AI returns a list of points with quotes, and suggested questions.
4. Our code checks every quote against the original message.
5. Our code looks for vague words and marks them as Unclear.
6. Our code builds the brief, the checklist and the message to the client.
7. The project is saved in Supabase and opens on its own page, where you can review and edit it.

If saving fails, you still see the results, with a warning to copy them.

## How we stop the AI from guessing

**Quote check.** Every Confirmed or Unclear point must come with a quote from the client's message. If our code can't find that quote in the message, it removes the point. Capital letters, extra spaces and curly quotation marks don't matter.

This proves that the client wrote those words. It does not prove that the words support the point: the AI can still misread a real quote. That is why the quote is always shown next to the point.

**Vague words.** Our code looks for a fixed list of words, such as "modern", "simple", "nice" and "ASAP". A point that rests only on such a word can't stay Confirmed. A vague word that the AI missed is added as an Unclear point with its own question. Words about time are skipped if the client also gave a clear date.

**The brief is built by code.** The AI doesn't write the brief. Our code builds it from the checked points, and writes "To be confirmed" next to everything Unclear or Missing.

**Missing points** have no quote, because the client didn't mention them. They are the AI's suggestions of what to ask about.

## Main technical decisions

- **The AI only finds the points and questions; code does the rest.** The same points always give the same brief, and code is easier to test than an AI answer.
- **Two AI providers.** Groq takes over if Gemini is busy or fails. Both answers go through the same checks.
- **The original message and its points can't be edited.** They are the evidence. You edit the brief, checklist, questions and message instead.
- **A project is saved in one step.** The project, its message and its points are all saved together, or not at all.
- **Only the backend talks to the database and the AI.** The frontend has no secret keys, and the database blocks public access.
- **Autosave sends one save at a time, with only what changed.** This stops an older save from replacing a newer one while you work.
- **The client's text is always shown as plain text,** never as HTML, so code pasted into a message doesn't run.

## APIs, AI models, tools and libraries

- **AI:** Google Gemini API, with the Groq API as a backup. The models are set with `GEMINI_MODEL` and `GROQ_MODEL`.
- **Backend:** Python, FastAPI, Uvicorn, Pydantic, python-dotenv, httpx, pypdf, python-multipart, and the official `google-genai`, `groq` and `supabase` libraries
- **Frontend:** Next.js, React, TypeScript, Tailwind CSS
- **Database:** Supabase (PostgreSQL)
- **Testing and checks:** pytest, ESLint

## Setup

You need Python 3.12 and Node 20.9 or newer

### 1. Database (optional)

To try the app without a database, skip this step and keep `USE_FAKE_DB=true` in step 2. Projects are then lost when the backend stops.

To save projects:

1. Create a new, empty Supabase project.
2. Open its SQL Editor, paste in `supabase/migrations/0001_initial_schema.sql` and run it once, then paste and run `supabase/migrations/0002_add_auth_owner.sql`.
3. Under **Authentication**, enable **Anonymous sign-ins** and turn **Confirm email** **OFF** (the built-in Supabase email service only sends to your own team).
4. Copy the project's URL, secret key (`sb_secret_...` for backend), and publishable key (`sb_publishable_...` for frontend) for steps 2 and 3.

Don't run the file on a project that already has these tables. It stops without changing anything.

### 2. Backend

Windows (PowerShell):

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

In Git Bash, use `source venv/Scripts/activate` instead of `venv\Scripts\activate`.

macOS or Linux:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

If you already have a `.env` file, skip the last command, because it would replace it.

Fill in `backend/.env`:

- `GEMINI_API_KEY` and `GEMINI_MODEL`: needed to analyse messages
- `GROQ_API_KEY` and `GROQ_MODEL`: optional backup. The model must support strict structured outputs, such as `openai/gpt-oss-120b`.
- `GROQ_STT_MODEL`: turns voice notes into text, such as `whisper-large-v3-turbo`. It also needs `GROQ_API_KEY`. Without it, voice notes are off and everything else works.
- `ALLOWED_ORIGINS`: the frontend's address, `http://localhost:3000`
- `USE_FAKE_DB`: `true` to keep projects in memory only, `false` to use Supabase
- `SUPABASE_URL` and `SUPABASE_SECRET_KEY`: needed when `USE_FAKE_DB=false`

Start the backend:

```bash
python -m uvicorn app.main:app --reload
```

http://localhost:8000/health should show `{"status":"ok"}`. You can try the API at http://localhost:8000/docs.

### 3. Frontend

Open a second terminal in the main folder. The commands are the same on every system:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Use `localhost`, not `127.0.0.1`, or the backend will refuse the requests.

`frontend/.env.local` has two settings. Restart the frontend after you change them.

- `NEXT_PUBLIC_API_URL`: the backend's address, `http://localhost:8000`
- `NEXT_PUBLIC_USE_FAKE_DATA`: `true` always shows the same sample project and never calls the backend. Keep it `false` for real use.
- `NEXT_PUBLIC_SUPABASE_URL`: your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: your Supabase publishable key (`sb_publishable_...`)

Never put secret keys in this file. Everything in it is visible in the browser.

### 4. Put it online

We planned these steps for Render and Vercel. We have not tested them yet.

Backend on Render:

- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"`
- Health check path: `/health`
- Add the variables from step 2, with `USE_FAKE_DB=false` and `ALLOWED_ORIGINS` set to the frontend's address

Frontend on Vercel:

- Root directory: `frontend`
- Set `NEXT_PUBLIC_API_URL` to the backend's address and `NEXT_PUBLIC_USE_FAKE_DATA` to `false`

## Testing

Backend, from the `backend` folder with the virtual environment active:

```bash
python -m pytest tests
```

These tests use a fake AI and an in-memory database, so they need no keys. The database tests are skipped unless you set `SUPABASE_TEST_URL`, `SUPABASE_TEST_SECRET_KEY` and `SUPABASE_TEST_PUBLISHABLE_KEY`. Use a separate Supabase project for them. They refuse to run on the project in `SUPABASE_URL`.

Frontend, from the `frontend` folder:

```bash
npm run lint
npm run typecheck
npm run build
```

To run our 10 test messages through the real AI, use this from the main folder with the virtual environment active. It needs the AI keys and saves nothing:

```bash
python scripts/run_cases.py
```

Results on 30 December 2026:

- Backend: 146 tests passed (including 48 voice-note tests). The 8 database tests were skipped, because we have no test project set up yet.
- Frontend: lint, type check and build passed.
- In Chrome, with the real backend: we analysed a bakery example, edited the title, a brief line, a question and the message, and everything was still there after a refresh. Deleting the project worked too.
- We also gave Gemini a wrong key on purpose, and Groq answered instead.

## Known limitations

- Signed-in users (email/password or one-click anonymous judge) get their own projects synced to Supabase; guest mode saves projects in browser storage only.
- There is no password reset yet, and email confirmation is turned off for sign-up.
- AI answers can vary. The same message can give slightly different points each time, so always review the result.
- The quote check can't tell whether the AI understood a quote correctly.
- File import (`POST /import`) accepts text-based `.pdf` (up to 20 pages), `.txt` (UTF-8, UTF-16, Windows-1252), and `.eml` (plain text or HTML fallback without scripts/links; attachments ignored; trailing quoted replies stripped with a warning) up to 10 MB and 10,000 characters. Scanned/image-only PDFs and password-protected PDFs are rejected with clear errors. Uploaded files are never stored, logged, or analysed automatically.
- Voice notes can be `.ogg`, `.opus`, `.mp3`, `.m4a`, `.wav`, `.webm` or `.flac`, up to 10 MB. They are not translated. Words can be misheard, so check the text before you analyse it. Silence and noise are rejected, but a few invented words can still appear in a note that also has speech. Groq's free plan allows only a limited number of voice notes per minute.
- The vague word list is fixed and in English.
- Messages are sent to Google Gemini or Groq, and voice notes to Groq, so don't share private details.
- An analysis can take up to about 45 seconds if the backup is needed.
- Guest-mode projects are kept only in your browser; signed-in users and judges sync via `GET /projects`.
- If the same project is open in two tabs, the last save wins.

## AI tools and services used

In the product:
- Google Gemini API: analyses the client's message
- Groq API: backup if Gemini fails, and turns voice notes into text

During development:
- Claude: planning, prompts, documentation and the Round 1 presentation
- Claude Code (Aryan): frontend, connecting it to the backend, the Groq backup, and backend checks and fixes
- Google Antigravity ([Aditya / Harshal]): [first version of the backend / database and test messages]
- Agent skills used by these tools: [names from skills-lock.json]


The team chose the features, made the technical decisions and is responsible for the final code.

## Round 3 plan

- Project Memory
- Understanding Check
- AI Writer

## Team

- **Aditya Chavan:** AI and backend. Gemini and Groq, quote check, API.
- **Aryan Kulkarni:** Frontend and UX. API contract, all screens, connecting to the backend.
- **Harshal Bangar:** Database and testing. Supabase, save and load, test messages.
