import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { parseEnv } from "node:util";
const file = new URL("../.dev.vars", import.meta.url);
let settings = "";
try {
  settings = readFileSync(file, "utf8");
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
let code = parseEnv(settings).CRM_SETUP_CODE?.trim();
if (!code) {
  code = randomBytes(18).toString("base64url");
  const key = /^[ \t]*(?:export[ \t]+)?CRM_SETUP_CODE[ \t]*=.*$/gm;
  const line = "CRM_SETUP_CODE=" + code;
  writeFileSync(
    file,
    key.test(settings)
      ? settings.replace(key, line)
      : settings + "\n" + line + "\n",
    { mode: 0o600 },
  );
}
if (code.length < 20 || code.length > 256)
  throw Error("Configura un código de entre 20 y 256 caracteres en .dev.vars.");
console.log(
  "\nCódigo privado para la primera cuenta local de Marco Seguro\n\n" +
    code +
    "\n\nNo lo compartas. Inicia npm run dev y abre http://crm.localhost:5173/. Si ya creaste el propietario, el código no permite volver a registrarse.\n",
);
