import { InvalidRun, object, verifyRun, type Board } from "./verify";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const BODY_LIMIT = 3 * 1024 * 1024;
const ORDER = "score DESC, cluesUsed ASC, elapsedMs ASC, finished ASC, id ASC";
const FIELDS = "id, name, score, cluesUsed, elapsedMs";
const DAY = 86_400_000;

export function rankedRoute(path: string) {
  const match = /^\/ranked\/(daily|endless)\/(\d{4}-\d\d-\d\d)(?:\/(start|finish))?$/.exec(path);
  if (!match) return null;
  const [, board, date, action] = match;
  const time = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) return null;
  return { board: board as Board, date, action };
}

async function readBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) throw new InvalidRun();
  let size = 0;
  let raw = "";
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      void reader.cancel();
      throw new RangeError("body too large");
    }
    raw += decoder.decode(value, { stream: true });
  }
  return raw + decoder.decode();
}

export class RankedBoard {
  private readonly sql: SqlStorage;
  constructor(private readonly ctx: DurableObjectState) {
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY, started INTEGER NOT NULL, finished INTEGER, fingerprint TEXT,
      name TEXT, score INTEGER, cluesUsed INTEGER, elapsedMs INTEGER)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS leaderboard ON runs (${ORDER}) WHERE finished IS NOT NULL`);
    this.sql.exec("CREATE INDEX IF NOT EXISTS pending ON runs (started) WHERE finished IS NULL");
  }

  private snapshot(id?: string) {
    const scores = this.sql.exec(`SELECT ${FIELDS} FROM runs WHERE finished IS NOT NULL ORDER BY ${ORDER} LIMIT 10`).toArray();
    if (!id) return { scores, mine: null };
    const entry = this.sql.exec(`SELECT ${FIELDS} FROM runs WHERE id = ? AND finished IS NOT NULL`, id).one();
    const { rank } = this.sql.exec(`SELECT COUNT(*) + 1 AS rank FROM runs
      WHERE finished IS NOT NULL AND (-score, cluesUsed, elapsedMs, finished, id) <
        (SELECT -score, cluesUsed, elapsedMs, finished, id FROM runs WHERE id = ?)`, id).one();
    return { scores, mine: { rank, entry } };
  }

  async fetch(request: Request): Promise<Response> {
    const { board, date, action } = rankedRoute(new URL(request.url).pathname)!;
    if (!action && request.method === "GET") return Response.json(this.snapshot());
    if (!action || request.method !== "POST") return new Response("method not allowed", { status: 405 });
    try {
      const raw = await readBody(request, action === "start" ? 256 : BODY_LIMIT);
      const body: unknown = JSON.parse(raw);
      if (!object(body) || typeof body.runId !== "string" || !UUID.test(body.runId)) throw new InvalidRun();
      const id = body.runId;
      const now = Date.now();
      if (action === "start") {
        this.ctx.storage.transactionSync(() => {
          this.sql.exec("DELETE FROM runs WHERE finished IS NULL AND started < ?", now - DAY);
          this.sql.exec("INSERT OR IGNORE INTO runs (id, started) VALUES (?, ?)", id, now);
        });
        return Response.json({ runId: id });
      }
      if (typeof body.name !== "string" || !object(body.proof)) throw new InvalidRun();
      const name = body.name.trim().slice(0, 16) || "anon";
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
      const fingerprint = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      return this.ctx.storage.transactionSync(() => {
        const [row] = this.sql.exec<{ started: number; fingerprint: string | null }>(
          "SELECT started, fingerprint FROM runs WHERE id = ?", id).toArray();
        if (!row) return new Response("unknown run", { status: 404 });
        if (row.fingerprint !== null) {
          if (row.fingerprint !== fingerprint) return new Response("run already submitted", { status: 409 });
        } else {
          if (now - row.started > DAY) return new Response("expired run", { status: 410 });
          const stats = verifyRun(board, date, body.proof, now - row.started);
          this.sql.exec(`UPDATE runs SET finished=?, fingerprint=?, name=?, score=?, cluesUsed=?, elapsedMs=?
            WHERE id=?`, now, fingerprint, name, stats.score, stats.cluesUsed, stats.elapsedMs, id);
        }
        return Response.json(this.snapshot(id));
      });
    } catch (error) {
      if (error instanceof RangeError) return new Response("body too large", { status: 413 });
      if (error instanceof InvalidRun || error instanceof SyntaxError) return new Response("invalid submission", { status: 400 });
      throw error;
    }
  }
}
