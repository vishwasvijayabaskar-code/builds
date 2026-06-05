// Blob storage abstraction. Default = local disk (zero deps, runs immediately).
// If AWS creds + S3_BUCKET are set and @aws-sdk/client-s3 is installed, blobs go
// to S3 instead. Either way the stored bytes are ciphertext — storage is dumb.

import { mkdir, readFile, writeFile, readdir, unlink, stat } from "node:fs/promises";
import { join } from "node:path";

const DATA_DIR = new URL("./vault-data/", import.meta.url).pathname;

async function diskStore() {
  await mkdir(DATA_DIR, { recursive: true });
  return {
    kind: "disk",
    async put(id, envelope) {
      await writeFile(join(DATA_DIR, `${id}.json`), JSON.stringify(envelope));
    },
    async get(id) {
      return JSON.parse(await readFile(join(DATA_DIR, `${id}.json`), "utf8"));
    },
    async list() {
      const files = (await readdir(DATA_DIR)).filter((f) => f.endsWith(".json"));
      const out = [];
      for (const f of files) {
        const id = f.replace(/\.json$/, "");
        const env = JSON.parse(await readFile(join(DATA_DIR, f), "utf8"));
        const { size } = await stat(join(DATA_DIR, f));
        out.push({ id, name: env.name || id, size, created: env.created });
      }
      return out.sort((a, b) => (b.created || 0) - (a.created || 0));
    },
    async del(id) {
      await unlink(join(DATA_DIR, `${id}.json`)).catch(() => {});
    },
  };
}

async function s3Store() {
  const { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command, DeleteObjectCommand } =
    await import("@aws-sdk/client-s3");
  const client = new S3Client({ region: process.env.AWS_REGION || "us-east-1" });
  const Bucket = process.env.S3_BUCKET;
  const key = (id) => `vault/${id}.json`;
  const read = async (Body) => JSON.parse(await Body.transformToString());
  return {
    kind: "s3",
    async put(id, env) {
      await client.send(new PutObjectCommand({ Bucket, Key: key(id), Body: JSON.stringify(env), ContentType: "application/json" }));
    },
    async get(id) {
      const r = await client.send(new GetObjectCommand({ Bucket, Key: key(id) }));
      return read(r.Body);
    },
    async list() {
      const r = await client.send(new ListObjectsV2Command({ Bucket, Prefix: "vault/" }));
      return (r.Contents || []).map((o) => ({ id: o.Key.replace(/^vault\/|\.json$/g, ""), size: o.Size, created: o.LastModified?.getTime() }));
    },
    async del(id) {
      await client.send(new DeleteObjectCommand({ Bucket, Key: key(id) }));
    },
  };
}

export async function getStore() {
  if (process.env.S3_BUCKET) {
    try {
      return await s3Store();
    } catch (e) {
      console.warn("S3 unavailable, falling back to disk:", e.message);
    }
  }
  return diskStore();
}
