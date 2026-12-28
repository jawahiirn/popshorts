import { DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface Storage {
  put(key: string, body: Uint8Array, mime: string): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  /** A short-lived link; the files themselves stay private. With downloadName, the browser saves the file. */
  signedUrl(key: string, ttlSeconds?: number, downloadName?: string): Promise<string>;
  /** Deletes every file whose key starts with `prefix`. */
  removeAll(prefix: string): Promise<void>;
}

/** Cloudflare R2 through the S3 API. Reads R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET. */
export function r2Storage(env: Record<string, string | undefined> = process.env): Storage {
  const missing = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(", ")}`); // names only
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.R2_ACCESS_KEY_ID!, secretAccessKey: env.R2_SECRET_ACCESS_KEY! },
  });
  const Bucket = env.R2_BUCKET!;
  return {
    async put(key, body, mime) {
      await client.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: mime }));
    },
    async get(key) {
      const res = await client.send(new GetObjectCommand({ Bucket, Key: key }));
      return res.Body!.transformToByteArray();
    },
    signedUrl: (key, ttl = 3600, downloadName) =>
      getSignedUrl(client, new GetObjectCommand({ Bucket, Key: key, ResponseContentDisposition: downloadName ? `attachment; filename="${downloadName}"` : undefined }), { expiresIn: ttl }),
    async removeAll(prefix) {
      if (!prefix) throw new Error("removeAll needs a prefix");
      // A video has far fewer than the 1000 files one page returns.
      const found = await client.send(new ListObjectsV2Command({ Bucket, Prefix: prefix }));
      const Objects = (found.Contents ?? []).map((o) => ({ Key: o.Key! }));
      if (Objects.length) await client.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects } }));
    },
  };
}

/** In-memory storage for tests and local runs. */
export function memoryStorage(): Storage & { keys(): string[] } {
  const files = new Map<string, { body: Uint8Array; mime: string }>();
  return {
    async put(key, body, mime) {
      files.set(key, { body, mime });
    },
    async get(key) {
      const f = files.get(key);
      if (!f) throw new Error(`No such file: ${key}`);
      return f.body;
    },
    async signedUrl(key, _ttl, downloadName) {
      return `memory://${key}${downloadName ? `?download=${downloadName}` : ""}`;
    },
    async removeAll(prefix) {
      if (!prefix) throw new Error("removeAll needs a prefix");
      for (const key of [...files.keys()]) if (key.startsWith(prefix)) files.delete(key);
    },
    keys: () => [...files.keys()],
  };
}
