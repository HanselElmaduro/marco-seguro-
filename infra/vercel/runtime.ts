import { writeRevision } from "./revision";
import { get, head, put, del, BlobPreconditionFailedError } from "@vercel/blob";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const development = false;
export const hostedOnVercel = true;
export const setupDigest = process.env.CRM_FIRST_LINK_SHA256 || "";
const database = "private/marco.sqlite";
const options = { access: "private" as const, useCache: false };
function migrate(db: DatabaseSync) {
  const version = Number(db.prepare("PRAGMA user_version").get()?.user_version);
  const dir = path.join(process.cwd(), "drizzle");
  const files = readdirSync(dir)
    .filter((f) => /^\d+_.*\.sql$/.test(f))
    .sort();
  if (!files.length || version > files.length)
    throw Error("Invalid database version");
  for (let i = version; i < files.length; i++) {
    db.exec(readFileSync(path.join(dir, files[i]), "utf8"));
    db.exec("PRAGMA user_version=" + (i + 1));
  }
}
// An isolated SQLite file per operation. Every write is conditional on the
// exact version read. On conflict, replay the entire batch on the latest copy.
async function execute(statements: Statement[], raw = false) {
  const write = statements.some((q) => !/^\s*select\b/i.test(q.sql));
  for (let attempt = 0; attempt < 5; attempt++) {
    const blob = await get(database, {
      ...options,
      headers: { "Accept-Encoding": "identity" },
    });
    if (blob && (!blob.stream || !blob.blob.etag))
      throw Error("Missing database revision");
    const dir = mkdtempSync(path.join(tmpdir(), "marco-"));
    const file = path.join(dir, "crm.sqlite");
    try {
      if (blob?.stream)
        writeFileSync(
          file,
          new Uint8Array(await new Response(blob.stream).arrayBuffer()),
          { mode: 0o600 },
        );
      const db = new DatabaseSync(file);
      let result;
      try {
        db.exec("PRAGMA foreign_keys=ON; BEGIN");
        migrate(db);
        result = statements.map((q) => {
          const stmt = db.prepare(q.sql);
          if (raw) stmt.setReturnArrays(true);
          const results = stmt.all(...q.args);
          const changes = Number(db.prepare("SELECT changes() n").get()?.n);
          return { success: true, results, meta: { changes } };
        });
        db.exec("COMMIT");
      } finally {
        db.close();
      }
      if (write) {
        try {
          const revision = blob
            ? await writeRevision(blob.blob.etag, () => head(database))
            : undefined;
          if (revision === null) continue;
          await put(database, readFileSync(file), {
            access: "private",
            addRandomSuffix: false,
            contentType: "application/octet-stream",
            ...(revision
              ? { ifMatch: revision, allowOverwrite: true }
              : { allowOverwrite: false }),
          });
        } catch (error) {
          if (
            error instanceof BlobPreconditionFailedError ||
            (!blob && /already exists/i.test(String(error)))
          )
            continue;
          throw error;
        }
      }
      return result;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  throw Error("Concurrent database writes. Please retry.");
}
class Statement {
  constructor(
    readonly sql: string,
    readonly args: SQLInputValue[] = [],
  ) {}
  bind(...args: SQLInputValue[]) {
    return new Statement(this.sql, args);
  }
  async raw() {
    return (await execute([this], true))[0].results;
  }
  async all() {
    return (await execute([this]))[0];
  }
  run() {
    return this.all();
  }
}
const DB = {
  prepare: (sql: string) => new Statement(sql),
  batch: (queries: Statement[]) => execute(queries),
};
const BUCKET = {
  async put(
    key: string,
    data: ArrayBuffer,
    opts: { httpMetadata: { contentType: string } },
  ) {
    await put("media/" + key, data, {
      access: "private",
      contentType: opts.httpMetadata.contentType,
      addRandomSuffix: false,
      ...(key.startsWith("chunks/") ? { ttlDays: 1 } : {}),
    });
  },
  async delete(key: string | string[]) {
    await del([key].flat().map((k) => "media/" + k));
  },
  async get(key: string, opts?: { range?: Headers }) {
    const range = opts?.range?.get("range");
    const res = await get("media/" + key, {
      ...options,
      headers:
        range && /^bytes=(?:\d+-\d*|-\d+)$/.test(range) ? { Range: range } : {},
    });
    if (!res?.stream) return null;
    const partial = res.headers
      .get("content-range")
      ?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
    return {
      body: res.stream,
      size: partial ? Number(partial[3]) : res.blob.size,
      range: partial
        ? {
            offset: Number(partial[1]),
            length: Number(partial[2]) - Number(partial[1]) + 1,
          }
        : undefined,
      httpMetadata: { contentType: res.blob.contentType },
      arrayBuffer: () => new Response(res.stream).arrayBuffer(),
    };
  },
};
export const env = { DB, BUCKET } as unknown as Cloudflare.Env;
