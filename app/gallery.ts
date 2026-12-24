import type { Album, Shot } from "./works";
export const formats = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
] as const;
export const maxFile = 25 * 1024 * 1024;
export const maxShots = 20;
export type Gallery = Omit<Album, "shots"> & {
  projectId?: string;
  id: string;
  published: boolean;
  shots: Array<Shot & { id: string; src: string; video: boolean }>;
};
export function matchesMedia(bytes: Uint8Array, mime: string) {
  const starts = (...b: number[]) => b.every((v, i) => bytes[i] === v);
  const tag = (offset: number) =>
    String.fromCharCode(...bytes.slice(offset, offset + 4));
  if (bytes.length < 12) return false;
  switch (mime) {
    case "image/jpeg":
      return starts(255, 216, 255);
    case "image/png":
      return starts(137, 80, 78, 71, 13, 10, 26, 10);
    case "image/webp":
      return tag(0) === "RIFF" && tag(8) === "WEBP";
    case "video/mp4":
      return tag(4) === "ftyp";
    case "video/webm":
      return starts(26, 69, 223, 163);
    default:
      return false;
  }
}
