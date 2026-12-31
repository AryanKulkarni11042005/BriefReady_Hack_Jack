# BriefReady by Hack_Jack

Paste a client's message and see what is confirmed, what is unclear and what is missing.

**Live project:** https://brief-ready-hack-jack.vercel.app

## Try it in one minute

1. Open the live project and choose **Continue as judge** or **Continue as guest**. You don't need an account.
2. Choose an example, paste a client's message, or upload a file or voice note.
3. Choose **Analyse** and check the Confirmed, Unclear and Missing points.
4. Open **Brief**, **Questions** and **Message to client** to edit and copy the results.

The first request can take about a minute if the server has been asleep.

## The problem

Clients often describe a project in a short, loose message: "Build a modern website for my restaurant quickly." It is easy to start work on guesses. What does "modern" mean? When is "quickly"? How many pages?

BriefReady is for freelancers who get requests like this. It helps them see what the client really said and what to ask before they start.

## Completed features (Round 2)

**Main workflow**

- Sorts a client's message into Confirmed, Unclear and Missing points
- Shows the client's exact words for every Confirmed and Unclear point, highlighted in the original message
- Builds a brief and a deliverables checklist that you can edit
- Suggests questions for the client, most important first
- Writes a message to the client, in an email and a shorter chat version
- Lets you fill in an unclear or missing point once you know the answer, and shows how many points are settled
- Copies the brief, the questions or the message as plain text

**Adding a message**

- Paste text, or upload a text-based `.pdf`, `.txt` or `.eml` file
- Upload a voice note, which is turned into text
- Check and correct the text first. Uploaded files are never analysed automatically

**Projects and accounts**

- Sign up with an email and password, or enter as a judge or guest with one click
- Saves your changes automatically, and lets you reopen or delete a project
- Keeps each user's projects private to them
- Works on phones, with light and dark mode

## How it works

1. You paste the client's message, or upload a file or voice note and check its text. Then you choose Analyse.
2. The backend sends the message to Gemini. If Gemini fails, it asks Groq instead.
3. The AI returns a list of points with quotes, and suggested questions.
4. Our code checks every quote against the original message.
5. Our code looks for vague words and marks them as Unclear.
6. Our code builds the brief, the checklist and the message to the client.
7. The project is saved and opens on its own page, where you can review and edit it. Accounts and judges use Supabase. Guests use their own browser.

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
- **Only the backend talks to the project tables and the AI.** The frontend uses Supabase only for login, with a publishable key. It has no secret keys, and the database blocks public access.
- **Every project has an owner.** The backend checks the login token and only returns that user's projects.
- **File types are checked by content, not only by name.** A photo renamed to `.ogg` is refused. Uploaded files are not stored.
- **Autosave sends one save at a time, with only what changed.** This stops an older save from replacing a newer one while you work.
- **The client's text is always shown as plain text,** never as HTML, so code pasted into a message doesn't run.

## Changes to the original plan

| Round 1 plan | What we did | Why |
|---|---|---|
| Gemini only | Added Groq as a backup | Gemini was sometimes busy, and the main workflow should still work |
| Paste text only | Added PDF, text, email and voice note upload | Clients don't always send their request as a typed message |
| Voice notes in the future | Built in Round 2 | Voice notes are a common way to send a request |
| No accounts planned | Added sign-up, judge and guest access | Projects should be private, and judges should get in with one click |
| The AI marks vague words | Our code also checks for them | The AI once marked "modern" as Confirmed |
| Browser extension and Quotation Assistant, if time allowed | Moved to future work | We finished the main workflow first |

## APIs, AI models, tools and libraries

- **AI:** Google Gemini API for analysis, with the Groq API as a backup. Groq also turns voice notes into text with a Whisper model. The models are set with `GEMINI_MODEL`, `GROQ_MODEL` and `GROQ_STT_MODEL`.
- **Backend:** Python, FastAPI, Uvicorn, Pydantic, PyJWT, python-dotenv, httpx, pypdf, python-multipart, and the official `google-genai`, `groq` and `supabase` libraries
- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, Motion and `supabase-js`
- **Database and login:** Supabase (PostgreSQL and Supabase Auth)
- **Hosting:** Vercel for the frontend and Render for the backend
- **Testing and checks:** pytest, ESLint, TypeScript

## Setup

You need Python 3.12 and Node 20.9 or newer

### 1. Database (optional)

To try the app without a database, skip this step and keep `USE_FAKE_DB=true` in step 2. Projects are then lost when the backend stops.

To save projects:

1. Create a new, empty Supabase project.
2. Open its SQL Editor, paste in `supabase/migrations/0001_initial_schema.sql` and run it once, then paste and run `supabase/migrations/0002_add_auth_owner.sql`.
3. Under **Authentication**, enable **Anonymous sign-ins** and turn **Confirm email** **OFF** (the built-in Supabase email service only sends to your own team).
4. Copy the project's URL, secret key (`sb_secret_...` for backend), and publishable key (`sb_publishable_...` for frontend) for steps 2 and 3.

Don't run `0001_initial_schema.sql` on a project that already has these tables. It stops without changing anything.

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

`frontend/.env.local` has four settings. Restart the frontend after you change them.

- `NEXT_PUBLIC_API_URL`: the backend's address, `http://localhost:8000`
- `NEXT_PUBLIC_USE_FAKE_DATA`: `true` always shows the same sample project and never calls the backend. Keep it `false` for real use.
- `NEXT_PUBLIC_SUPABASE_URL`: your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: your Supabase publishable key (`sb_publishable_...`)

Never put secret keys in this file. Everything in it is visible in the browser.

### 4. Put it online

The live project runs on Render and Vercel. Use these steps to set up your own copy.

Backend on Render:

- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"`
- Health check path: `/health`
- Add the variables from step 2, with `USE_FAKE_DB=false` and `ALLOWED_ORIGINS` set to the frontend's address
- Set `PYTHON_VERSION` to a Python 3.12 version, such as `3.12.11`

Frontend on Vercel:

- Root directory: `frontend`
- Set `NEXT_PUBLIC_API_URL` to the backend's address and `NEXT_PUBLIC_USE_FAKE_DATA` to `false`
- Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Deploy again after you change these settings, because they are added when the site is built.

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

To run our 11 test messages through the real AI, use this from the main folder with the virtual environment active. It needs the AI keys and saves nothing:

```bash
python scripts/run_cases.py
```

Results on 30 and 31 December 2026:

- **Backend:** 167 tests passed, including tests for voice notes and vague words. The 9 database tests were skipped, because we have no separate test database.
- **Frontend:** lint, type check and build passed.
- **Live site, as a guest:** we analysed a yoga studio request, filled in a missing point and copied the brief. The change was still there after a refresh.
- **Backup AI:** we gave Gemini a wrong key on purpose, and Groq answered instead.
- **Voice:** we tested a real voice note that mixes Hindi, Marathi and English. It kept the budget and the date, but misheard some other words.
- **Fix from a real test:** BriefReady missed "really cool" in one voice note and marked "2000 or 3000 rupees" as Confirmed. We fixed the rules and added the message to our test messages.

## Known limitations

- Guest projects are kept only in that browser. Accounts and judge sessions are saved in Supabase.
- There is no password reset yet, and email confirmation is turned off for sign-up.
- AI answers can vary. The same message can give slightly different points each time, so always review the result.
- The quote check can't tell whether the AI understood a quote correctly.
- File upload accepts text-based `.pdf` (up to 20 pages), `.txt` (UTF-8, UTF-16, Windows-1252), and `.eml` (plain text or HTML fallback without scripts/links; attachments ignored; trailing quoted replies stripped with a warning) up to 10 MB and 10,000 characters. Scanned/image-only PDFs and password-protected PDFs are rejected with clear errors. Uploaded files are never stored, logged, or analysed automatically.
- Voice notes can be `.ogg`, `.opus`, `.mp3`, `.m4a`, `.wav`, `.webm` or `.flac`, up to 10 MB. They are not translated. Words can be misheard, so check the text before you analyse it. Silence and noise are rejected, but a few invented words can still appear in a note that also has speech. Groq's free plan allows only a limited number of voice notes per minute.
- The vague word list is fixed and in English.
- Messages are sent to Google Gemini or Groq, and voice notes to Groq, so don't share private details.
- An analysis can take up to about 45 seconds if the backup is needed.
- If the same project is open in two tabs, the last save wins.

## AI tools and services used

In the product:
- Google Gemini API: analyses the client's message
- Groq API: backup if Gemini fails, and turns voice notes into text

During development:
- Claude: planning, prompts, documentation and the project presentations
- Claude Code (Aryan): frontend, connecting it to the backend, the Groq backup, voice notes, and backend checks and fixes
- Google Antigravity (Aditya and Harshal): coding assistance
- Agent skills listed in `skills-lock.json`: caveman, frontend-design, graphify, grill-me, ponytail, supabase, supabase-postgres-best-practices, systematic-debugging and using-superpowers. Other skill files are in `.agents/skills`.

The team chose the features, made the technical decisions and is responsible for the final code.

## Round 3: three major improvements

1. **Project Memory:** paste the client's next message into the same project. BriefReady shows what changed in the scope, deadline or budget, and you accept or decline each change.
2. **Understanding Check:** write what you think the client wants. BriefReady compares it with the client's own words and shows what differs or has no support.
3. **AI Writer:** rewrite the brief or client message in a clearer or more suitable tone, without changing the agreed scope.

## Team

- **Aditya Chavan:** AI and backend. Gemini, quote check, API, and PDF, text and email import.
- **Aryan Kulkarni:** Frontend and UX. All screens, connecting to the backend, the Groq backup and voice notes.
- **Harshal Bangar:** Database, login and testing. Supabase, saving projects, accounts, judge and guest access, and test messages.