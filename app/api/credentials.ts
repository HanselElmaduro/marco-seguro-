import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { Buffer } from "node:buffer";

export function digest(raw: string) {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}
export function secret() {
  return randomBytes(32).toString("base64url");
}
function derive(password: string, salt: string) {
  return scryptSync(password, salt, 32, {
    N: 16384,
    r: 8,
    p: 5,
    maxmem: 32 * 1024 * 1024,
  });
}
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return ["scrypt-v1", salt, derive(password, salt).toString("hex")].join(":");
}
export function verifyPassword(password: string, stored?: string) {
  const [version, salt, key] = (stored || "").split(":");
  const attempt = derive(password, salt || "0".repeat(32));
  const expected = Buffer.from(key || "0".repeat(64), "hex");
  return (
    expected.length === attempt.length &&
    timingSafeEqual(attempt, expected) &&
    version === "scrypt-v1"
  );
}
