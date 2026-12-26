import "server-only";
import { r2Storage } from "@popshorts/storage";
import type { Storage } from "@popshorts/storage";

let storage: Storage | undefined;

export function getStorage(): Storage {
  storage ??= r2Storage();
  return storage;
}

/** A signer that never fails the page: if storage is not set up, there are no links. */
export async function sign(key: string): Promise<string> {
  try {
    return await getStorage().signedUrl(key, 3600);
  } catch {
    return "";
  }
}
