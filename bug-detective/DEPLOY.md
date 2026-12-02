# Bug Detective — Deployment Runbook

Follow this when deploying the jam build to **Cloudflare Pages** and the
leaderboard **Worker**.

## Prerequisites

- Cloudflare account with Pages, Workers, SQLite-backed Durable Objects and KV.
- `wrangler` CLI authenticated locally (`npx wrangler login`).

---

## 1. Deploy the Worker (leaderboard + seed)

```bash
cd bug-detective/worker

# First time only — create the KV namespace
npx wrangler kv namespace create BUG_LB --remote
# → outputs an id like:
#   { binding = "BUG_LB", id = "abc123..." }
# Paste the id into wrangler.toml's [[kv_namespaces]] block.

# Deploy
npx wrangler deploy
# → outputs the worker URL, e.g.
#   https://bug-detective-api.<account>.workers.dev
```

Deploy this Worker before rebuilding Pages. Wrangler applies the `RankedBoard` SQLite migration. The existing KV namespace serves historical boards.

Smoke-test the endpoints:

```bash
WORKER=https://bug-detective-api.<account>.workers.dev

curl "$WORKER/seed?date=2026-04-18"
# → {"date":"2026-04-18","seed":1234567}

curl "$WORKER/ranked/daily/2026-04-18"
# A new board returns {"scores":[],"mine":null}.
```

CORS is permissive (`Access-Control-Allow-Origin: *`) so the client can
call from anywhere.

---

## 2. Configure Cloudflare Pages for `bug-detective/`

In the Pages dashboard for your project:

| Setting | New value |
| --- | --- |
| Build command | `cd bug-detective && npm install && npm run build` |
| Build output directory | `bug-detective/dist` |
| Production branch | `main` |
| Environment variable | `VITE_LEADERBOARD_API=https://bug-detective-api.<account>.workers.dev` |

Then trigger a new deploy (push to `main` or "Retry deployment" in the
dashboard). Custom domains attach to the Pages project as usual.

---

## 3. Production smoke test

Once the deploy is green, browse the live URL and verify:

- [ ] Title splash renders ("Bug Detective", animated emojis, CTA pulses).
- [ ] Click → page-peel intro fires; mascot mid-flight reads as a chunky toy.
- [ ] Open the field notebook and pin the observation for the dated case.
- [ ] Select the corroborating envelope record, or earn a clue at a station.
- [ ] Choose **Make the call** and select the correct answer. The results show the reveal, score, clue count, elapsed time and the player's ranked row.
- [ ] Replay the case. The notebook resets and the next ranked run gets a fresh ID.
- [ ] Settings gear (top right) opens a panel with Sound toggle, hotkeys,
      About line.
- [ ] DevTools Network tab shows the worker calls succeed (`/seed`,
      the ranked board’s `/start` and `/finish`). The confirmed leaderboard row is labeled “(you)”.
- [ ] DevTools view-source shows the `vibej.am/2026/widget.js` script.
- [ ] On a narrow touch viewport, choose **Play simplified** and complete the notebook flow.

If any step fails, see [`bug-detective/README.md`](README.md) for the
relevant module.

---

## 4. Hand off for jam submission

Once production is green and smoke-tested, post a "ready for review"
message to the user with:

- Production URL.
- Worker URL.
- Smoke-test checklist results.

**The agent does NOT submit to <https://vibej.am/2026/> — the user runs
the final review and submits.**
