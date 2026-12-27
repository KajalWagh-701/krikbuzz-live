# Architecture
```mermaid
flowchart LR
  Sim[Ball simulator] --> Q[Serial queue] --> DB[(Postgres)]
  Q --> Hub[WebSocket hub] --> Web[Web client]
  Web -->|REST| API[Express API] --> DB
  API --> LLM[Groq]
  Q -. async .-> LLM
```
## Data model
users(id,email,name,hash,role), balls(seq,innings,data), predictions(user_id,innings,over_no,bucket,points; unique per user and over), chat(id,user_id,text,at). One fixed match: demo.
## Trade-offs
- Single process: simple and ordered, but no horizontal scaling.
- Replay and writes share a queue, so no gaps or duplicates.
- The LLM classifies questions; code computes every number.
- Moderation falls back to a word list if the LLM is down.
## At 100,000 fans
Per-process socket fan-out breaks first. Add several hub instances with Redis pub/sub, one separate simulator, a CDN for static files, and caching for leaderboard and replay.
