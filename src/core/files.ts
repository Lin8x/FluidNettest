// Files kept with something you found: photos, documents, recordings, anything. Small ones are
// part of the project, so they sync and are in backups; larger ones stay on this device.

export interface FileRec {
  id: string;
  /** The item it belongs to. */
  item: string;
  name: string;
  type: string;
  size: number;
  sha256: string;
  at: number;
  /** The file itself, base64, when it is small. */
  data?: string;
  /** What was read from inside it. */
  meta?: [string, string][];
}
export const INLINE = 512 * 1024;
export const MAX_FILE = 100 * 1024 * 1024;
export function fileKind(name: string, type = ""): { label: string; icon: string; kind: "doc" | "photo" | "message" } {
  if (/^image\//.test(type) || /\.(jpe?g|png|heic|heif|webp|gif|tiff?|bmp)$/i.test(name)) return { label: "Photo", icon: "image", kind: "photo" };
  if (/^video\//.test(type) || /\.(mp4|mov|mkv|webm|avi)$/i.test(name)) return { label: "Video", icon: "play", kind: "photo" };
  if (/^audio\//.test(type) || /\.(mp3|m4a|wav|ogg|flac)$/i.test(name)) return { label: "Sound", icon: "play", kind: "doc" };
  if (/message\/rfc822/.test(type) || /\.(eml|msg)$/i.test(name)) return { label: "Email", icon: "envelope", kind: "message" };
  return { label: "Document", icon: "doc", kind: "doc" };
}
export const fileSize = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
