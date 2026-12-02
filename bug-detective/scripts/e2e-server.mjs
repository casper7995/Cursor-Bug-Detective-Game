// Serve the game and an in-memory Worker on one origin for browser tests.
import { createServer } from "vite";
import { createLocalWorker } from "./local-worker.mjs";

const worker = await createLocalWorker();
const workerUrl = await worker.ready;
process.env.VITE_LEADERBOARD_API = "/__test_api__";
const vite = await createServer({ server: {
  host: "127.0.0.1", port: 5175, strictPort: true,
  proxy: { "/__test_api__": { target: workerUrl.origin, rewrite: path => path.slice("/__test_api__".length) } },
} });
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, async () => {
  await vite.close();
  await worker.dispose();
  process.exit(0);
});
await vite.listen();
