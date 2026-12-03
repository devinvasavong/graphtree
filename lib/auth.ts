/** Optional password for self-hosting (HTTP Basic auth; any user name). Server only. */
import { createHash, timingSafeEqual } from "node:crypto";

const hash = (value: string) => createHash("sha256").update(value).digest();

export function authorized(header: string | null, password: string | undefined): boolean {
  if (!password) return true;
  const encoded = header?.match(/^Basic (\S+)$/i)?.[1];
  if (!encoded) return false;
  const decoded = Buffer.from(encoded, "base64").toString("utf8");
  const colon = decoded.indexOf(":");
  return colon >= 0 && timingSafeEqual(hash(decoded.slice(colon + 1)), hash(password));
}
