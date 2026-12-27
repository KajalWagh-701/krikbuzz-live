# Krikbuzz Live
## Setup
`npm install`, copy `.env.example` to `.env`, fill it, `npm run dev`. Tests: `npm test` (`BASE_URL=http://localhost:3000 npm test` for contract).
## Test logins
TODO: add a fan and an admin demo login for graders.
## Feature status
- Built: M1-M7 (auth, live feed, WebSocket replay, predictions, chat moderation, AI commentary and Q&A)
- Not built: G1 Redis scaling, G2 innings summary, bonuses
## Assumptions
Overs are numbered from 1. "Next one" means a neighbouring bucket. LLM commentary runs only while viewers are connected; otherwise a template line is stored.
## AI usage log
- Claude: generated the initial architecture and code. TODO: record what you tested and changed.
