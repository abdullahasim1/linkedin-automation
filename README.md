# LinkedIn Command Center

Full-stack LinkedIn Management Dashboard powered by your **11 LinkedIn Agent Skills** (`.agents/skills/`), a **multi-provider AI runner** (Gemini default, plus OpenAI, Anthropic, OpenRouter), and **Official LinkedIn OAuth 2.0** live publishing.

## Folder Structure

```text
linkedin-test/
├── .agents/skills/       # 11 LinkedIn SKILL.md definitions (read live by backend)
├── backend/              # Express API (OAuth 2.0, /rest/posts publish, AI skill runner, file sync)
├── frontend/             # React + Vite LinkedIn Management Dashboard
├── linkedin/             # voice.md, plan.md, log.md
├── inputs/               # profile.txt, my-posts.txt, video_transcript.txt
├── out/                  # Generated drafts, audits, and skill outputs
├── scripts/dev.mjs       # Starts backend (:4000) + frontend (:5173) together
├── .env.example          # Environment variables template
└── package.json          # Root scripts
```

## Quick Start

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Fill in `.env`:
   - **AI Skill Runner (Gemini default):** Set `GEMINI_API_KEY=...` (or switch `AI_PROVIDER=openai|anthropic|openrouter` with the matching key).
   - **LinkedIn Live Publishing (Official OAuth 2.0):**
     1. Go to [LinkedIn Developers](https://www.linkedin.com/developers/apps) and create an app.
     2. Under **Products**, enable **Sign In with LinkedIn using OpenID Connect** and **Share on LinkedIn**.
     3. Under **Auth → Authorized redirect URLs**, add:
        `http://localhost:4000/api/linkedin/callback`
     4. Copy **Client ID** and **Client Secret** into `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET` in `.env`.

3. **Run live (Frontend + Backend together):**
   ```bash
   npm run dev
   ```
   - Dashboard UI: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api/health`
