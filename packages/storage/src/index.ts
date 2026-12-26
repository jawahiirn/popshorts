import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface Storage {
  put(key: string, body: Uint8Array, mime: string): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  /** A short-lived link; the files themselves stay private. */
  signedUrl(key: string, ttlSeconds?: number): Promise<string>;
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
    signedUrl: (key, ttl = 3600) => getSignedUrl(client, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: ttl }),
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
    async signedUrl(key) {
      return `memory://${key}`;
    },
    keys: () => [...files.keys()],
  };
}
