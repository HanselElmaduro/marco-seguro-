// A compressed response can carry a weak ETag. Blob's conditional PUT requires
// the strong tag for exactly the version whose bytes we are editing.
export async function writeRevision(
  downloaded: string,
  lookup: () => Promise<{ etag: string }>,
): Promise<string | null> {
  if (!downloaded) throw Error("Missing database revision");
  if (!downloaded.startsWith("W/")) return downloaded;
  const { etag } = await lookup();
  if (!etag || etag.startsWith("W/"))
    throw Error("Missing strong database revision");
  // A concurrent writer might have advanced the object before lookup completed.
  // Never use a newer revision to commit an older snapshot.
  return etag === downloaded.slice(2) ? etag : null;
}
