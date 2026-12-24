// Keep each request below the function body limit, including on mobile.
export const chunkSize = 3 * 1024 * 1024;
export async function uploadMedia(url: string, file: File) {
  const id = crypto.randomUUID();
  for (let pos = 0; pos < file.size; pos += chunkSize) {
    const part = file.slice(pos, pos + chunkSize, file.type);
    const headers = new Headers({ "X-Marco": "1", "Content-Type": file.type });
    if (file.size > chunkSize) {
      headers.set("X-Upload", id);
      headers.set("X-Part", String(pos / chunkSize));
      headers.set("X-Total", String(file.size));
    }
    const res = await fetch(url, { method: "POST", headers, body: part });
    if (!res.ok || pos + chunkSize >= file.size) return res;
    if (res.status !== 202) throw Error("No se pudo confirmar la carga.");
  }
  throw Error("Selecciona un archivo con contenido.");
}
