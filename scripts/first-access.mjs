import { randomBytes, createHash } from "node:crypto";
const site = new URL(process.argv[2]);
if (site.protocol !== "https:" || site.username || site.password || site.href !== site.origin + "/")
  throw new Error("Indica únicamente la dirección HTTPS del CRM.");
const key = randomBytes(32).toString("hex");
console.log("CRM_FIRST_LINK_SHA256=" + createHash("sha256").update(key).digest("hex"));
console.log("Enlace privado para el primer registro. No lo compartas.");
console.log(site.origin + "/crm#inicio=" + key);
