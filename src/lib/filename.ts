export function slugifyFilename(filename: string): string {
  const extension = filename.split(".").pop()?.toLowerCase() || "mp3";
  const basename = filename.replace(/\.[^/.]+$/, "");
  const slug = basename
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `${crypto.randomUUID()}-${slug || "track"}.${extension}`;
}

export function isSafeMusicPath(path: string) {
  return /^hvl\/[a-f0-9-]{36}-[a-z0-9-]+\.mp3$/.test(path);
}
