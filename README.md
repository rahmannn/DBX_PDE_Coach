# Databricks DE Professional Coach
Storyline (mindmap -> Oct 2026 exam outline) + practice quiz + AI-generated questions + optional Firebase progress sync.

1. `npm i && cp .env.example .env.local` then fill values; `npm run dev`.
2. Push to GitHub, import the repo in Vercel, add the same env vars in Project Settings.
3. Firebase (optional): create project, enable Authentication > Anonymous and Firestore, paste web-app config into env vars. Rules:
   `match /progress/{uid} { allow read, write: if request.auth.uid == uid; }`
4. AI questions need ANTHROPIC_API_KEY. Set ACCESS_CODE so strangers cannot spend your credits.
5. Add questions in `lib/content.js` (fields: s=exam section, q, o, a=index, why, tip, bridge).

## Attribution
Imported practice and mock-exam questions (lib/bank.json) come from https://github.com/kengio/databricks-certification-study-guide (MIT License, (c) 2026 Suppaseth Charoenkarnka). They are community-written, not official Databricks material. Regenerate with a parser over its `resources/` folder.
