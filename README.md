# Bug Detective

**Bug Detective** is a browser mystery made for [Vibe Jam 2026](https://vibej.am/2026/). A cursor detective investigates one unusual detail on a hand-built 3D desk each day.

## How to play

1. Open **Inspect desk**, examine props, and pin an unusual observation.
2. Search the envelope records for a source that explains the observation, or earn a clue in any of the four arcade stations.
3. Choose **Make the call** and select one of four explanations. The results show how the physical evidence and record fit together.

The investigation is untimed. A correct call earns 1,000 base points plus one quarter of each station's arcade score, minus 25 points per full minute spent investigating. A wrong call scores zero. Extra stations offer bonus points and the monitor has an endless mode.

Cases use UTC dates. From December 2, 2026 the game follows a fixed ten-case rotation. Earlier date links use the original seeded case selection. The updated rules post to a separate daily leaderboard. The desk and daily case work without a configured leaderboard API.

## Tech (for builders)

Three.js + Vite + TypeScript; Vitest + Playwright for tests. See [`bug-detective/README.md`](bug-detective/README.md) for scripts, ports, and full stack detail.

## Repository map

- **Live game & local dev:** [`bug-detective/README.md`](bug-detective/README.md)
- **Deploy (Cloudflare Pages + Worker):** [`bug-detective/DEPLOY.md`](bug-detective/DEPLOY.md)
- **Jam hand-off / design notes:** [`bug-detective/HANDOFF.md`](bug-detective/HANDOFF.md)
- **Leaderboard worker API:** [`bug-detective/worker/README.md`](bug-detective/worker/README.md)

## Quick start

```bash
cd bug-detective
npm install
npm run dev
```

Details, **Playwright / `verify`**, and build notes: [`bug-detective/README.md`](bug-detective/README.md) and [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [LICENSE](LICENSE).

## Cross-browser audit

[`bug-detective/CROSS_BROWSER.md`](bug-detective/CROSS_BROWSER.md)

## Optional maintainer notes

Ship-direction context (not required to play or build): [`MAINTAINERS.md`](MAINTAINERS.md).
