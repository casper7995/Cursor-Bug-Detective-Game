import { build } from "esbuild";
import { Miniflare } from "miniflare";

// Browser and storage tests use isolated bindings, including for the legacy KV API.
export async function createLocalWorker(durableObjectsPersist = false) {
  const bundle = await build({
    entryPoints: ["worker/index.ts"], bundle: true, format: "esm", write: false,
  });
  const worker = new Miniflare({
    modules: true, script: bundle.outputFiles[0].text, compatibilityDate: "2026-04-15",
    kvNamespaces: ["BUG_LB"],
    durableObjects: { RANKINGS: { className: "RankedBoard", useSQLite: true } },
    durableObjectsPersist,
  });
  await worker.ready;
  return worker;
}
