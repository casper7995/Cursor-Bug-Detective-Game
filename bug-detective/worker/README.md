# Bug Detective Worker

The Worker serves the daily seed and two ranked boards per UTC date. Each board owns a SQLite-backed Durable Object. A submitted run, its rank and the top ten come from the same transaction.

## Ranked API

Use `/ranked/{daily|endless}/{YYYY-MM-DD}` as the board path.

| Method | Path | Result |
| --- | --- | --- |
| GET | Board path | Top ten entries in `scores`, with `mine: null` |
| POST | Board path + `/start` | Send `{runId}` with a fresh UUID v4 when play starts. Retrying returns the same ID and preserves the start time. |
| POST | Board path + `/finish` | Send `{runId, name, proof}`. The response includes `scores` and `mine: {rank, entry}`, including below the top ten. |

The daily proof contains the selected answer, pinned observation, envelope source (or null), and inputs for each claimed station. The Worker checks these against the dated case, replays the inputs, counts the earned clues and calculates the score. Ranked daily time runs from the first accepted start through receipt of the finish. Endless proof contains runner inputs and an attempt index. Rank uses the simulated climb and its duration. These checks establish that the submitted inputs could produce the result. They cannot establish who played the run.

Ties use fewer clues, shorter time, earlier finish and finally run ID. Retry a finish with the same serialized body after a lost acknowledgment. It returns the run's current rank. Changing a committed finish returns HTTP 409. Pending runs expire after 24 hours. The browser keeps the local result if it cannot confirm a rank.

## Seed and older builds

`GET /seed?date=YYYY-MM-DD` returns the date and its unsigned FNV-1a seed. Older builds can still read and write their KV boards through `/leaderboard` and `/score`. Historical KV entries contain client-supplied totals and stay on those boards. The ranked boards start empty.

## Deploy and verify

Deploy the Worker before publishing the frontend. Wrangler applies the checked-in SQLite migration and binds `RankedBoard` to `RANKINGS`. Keep the existing `BUG_LB` KV binding for older clients. Set the frontend build variable `VITE_LEADERBOARD_API` to the Worker URL. See the [deployment runbook](../DEPLOY.md).

From `bug-detective/`, run `npm test` for local workerd storage and replay checks. The Playwright suite starts an ephemeral Worker and Vite server together and exercises a browser retry after a committed finish loses its response.
