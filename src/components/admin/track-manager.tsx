"use client";

import { LoaderCircle, Save, Search, Trash2, Upload, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { slugifyFilename } from "@/lib/filename";
import { createClient } from "@/lib/supabase/client";
import type { Track } from "@/types/database";

type Draft = Pick<Track, "title" | "artist" | "album" | "track_number" | "is_active">;
type UploadStatus = "ready" | "uploading" | "done" | "error";
type UploadItem = Draft & { id: string; file: File; status: UploadStatus; error?: string };

const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
const errorText = async (response: Response) => ((await response.json().catch(() => ({})) as { error?: string }).error ?? "Thao tác không thành công.");
const nameWithoutExtension = (name: string) => name.replace(/\.mp3$/i, "").replace(/^\d+[\s._-]+/, "").replace(/[-_]+/g, " ").trim() || "Bài hát chưa có tên";
const numberFromTag = (value: string | undefined, fallback: number) => {
  const first = Number.parseInt(value?.split("/")[0] ?? "", 10);
  return Number.isInteger(first) && first > 0 ? first : fallback;
};

type Tags = { title?: string; artist?: string; album?: string; track?: string };

function synchsafe(bytes: Uint8Array, offset: number) {
  return (bytes[offset] << 21) | (bytes[offset + 1] << 14) | (bytes[offset + 2] << 7) | bytes[offset + 3];
}

function decodeId3Text(bytes: Uint8Array) {
  if (bytes.length < 2) return "";
  const encoding = bytes[0];
  const body = bytes.slice(1);
  try {
    const decoder = encoding === 3 ? new TextDecoder("utf-8") : encoding === 1 || encoding === 2 ? new TextDecoder("utf-16") : new TextDecoder("windows-1252");
    return decoder.decode(body).replace(/^\uFEFF/, "").replace(/\0/g, "").trim();
  } catch { return ""; }
}

async function tagsFor(file: File): Promise<Tags> {
  try {
    const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 512 * 1024)).arrayBuffer());
    if (bytes.length < 10 || String.fromCharCode(...bytes.slice(0, 3)) !== "ID3") return {};
    const version = bytes[3]; const tagEnd = Math.min(bytes.length, 10 + synchsafe(bytes, 6)); const tags: Tags = {};
    for (let offset = 10; offset + 10 <= tagEnd;) {
      const frame = String.fromCharCode(...bytes.slice(offset, offset + 4));
      if (!/^[A-Z0-9]{4}$/.test(frame)) break;
      const size = version === 4 ? synchsafe(bytes, offset + 4) : ((bytes[offset + 4] << 24) >>> 0) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7];
      if (size <= 0 || offset + 10 + size > tagEnd) break;
      const value = decodeId3Text(bytes.slice(offset + 10, offset + 10 + size));
      if (frame === "TIT2") tags.title = value;
      if (frame === "TPE1") tags.artist = value;
      if (frame === "TALB") tags.album = value;
      if (frame === "TRCK") tags.track = value;
      offset += 10 + size;
    }
    return tags;
  } catch { return {}; }
}

export function TrackManager({ initialTracks }: { initialTracks: Track[] }) {
  const router = useRouter();
  const [tracks, setTracks] = useState(initialTracks);
  const [queue, setQueue] = useState<UploadItem[]>([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const visible = useMemo(() => tracks.filter((track) => `${track.title} ${track.artist}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())), [search, tracks]);

  function draft(track: Track): Draft { return drafts[track.id] ?? { title: track.title, artist: track.artist, album: track.album, track_number: track.track_number, is_active: track.is_active }; }
  function change(track: Track, key: keyof Draft, value: string | boolean) { setDrafts((old) => ({ ...old, [track.id]: { ...draft(track), [key]: key === "track_number" ? Number(value) : value } })); }
  function changeQueue(id: string, key: keyof Draft, value: string | boolean) { setQueue((items) => items.map((item) => item.id === id ? { ...item, [key]: key === "track_number" ? Number(value) : value } : item)); }

  async function chooseFiles(files: FileList | null) {
    if (!files?.length) return;
    setMessage(null);
    const fileArray = Array.from(files);
    const offset = Math.max(0, ...tracks.map((track) => track.track_number), ...queue.map((item) => item.track_number));
    const items = await Promise.all(fileArray.map(async (file, index): Promise<UploadItem> => {
      const valid = file.name.toLowerCase().endsWith(".mp3") && ["audio/mpeg", "audio/mp3", ""].includes(file.type);
      if (!valid) return { id: crypto.randomUUID(), file, title: nameWithoutExtension(file.name), artist: "", album: "", track_number: offset + index + 1, is_active: true, status: "error", error: "Chỉ chấp nhận file MP3 với đuôi và MIME hợp lệ." };
      if (file.size > MAX_AUDIO_BYTES) return { id: crypto.randomUUID(), file, title: nameWithoutExtension(file.name), artist: "", album: "", track_number: offset + index + 1, is_active: true, status: "error", error: "File vượt quá 100 MB." };
      const tags = await tagsFor(file);
      return { id: crypto.randomUUID(), file, title: tags.title?.trim() || nameWithoutExtension(file.name), artist: tags.artist?.trim() || "", album: tags.album?.trim() || "", track_number: numberFromTag(tags.track, offset + index + 1), is_active: true, status: "ready" };
    }));
    setQueue((current) => [...current, ...items]);
  }

  async function uploadOne(item: UploadItem): Promise<Track | null> {
    const invalid = !item.title.trim() || !item.artist.trim() || !item.album.trim() || !Number.isInteger(item.track_number) || item.track_number < 1;
    if (invalid) { setQueue((items) => items.map((entry) => entry.id === item.id ? { ...entry, status: "error", error: "Cần title, artist, album và số thứ tự nguyên dương." } : entry)); return null; }
    setQueue((items) => items.map((entry) => entry.id === item.id ? { ...entry, status: "uploading", error: undefined } : entry));
    const storagePath = `hvl/${slugifyFilename(item.file.name)}`;
    const supabase = createClient();
    const { error: storageError } = await supabase.storage.from("music").upload(storagePath, item.file, { contentType: "audio/mpeg", upsert: false });
    if (storageError) { setQueue((items) => items.map((entry) => entry.id === item.id ? { ...entry, status: "error", error: `Storage: ${storageError.message}` } : entry)); return null; }
    const response = await fetch("/api/admin/tracks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: item.title.trim(), artist: item.artist.trim(), album: item.album.trim(), trackNumber: item.track_number, isActive: item.is_active, storagePath }) });
    if (!response.ok) { const message = await errorText(response); setQueue((items) => items.map((entry) => entry.id === item.id ? { ...entry, status: "error", error: `Metadata: ${message}` } : entry)); return null; }
    const result = await response.json() as { track: Track };
    setQueue((items) => items.map((entry) => entry.id === item.id ? { ...entry, status: "done" } : entry));
    return result.track;
  }

  async function uploadQueue() {
    const ready = queue.filter((item) => item.status === "ready" || item.status === "error");
    if (!ready.length) { setMessage("Hãy chọn ít nhất một file MP3 hợp lệ."); return; }
    setBusy("upload"); setMessage(null);
    const successful: Track[] = [];
    for (const item of ready) { const track = await uploadOne(item); if (track) successful.push(track); }
    if (successful.length) { setTracks((items) => [...items, ...successful].sort((a, b) => a.track_number - b.track_number)); router.refresh(); }
    const failed = ready.length - successful.length;
    setMessage(failed ? `Đã tải ${successful.length}/${ready.length} bài. ${failed} bài có lỗi, hãy sửa rồi thử lại.` : `Đã tải thành công ${successful.length} bài hát.`);
    setBusy(null);
  }

  async function save(track: Track) { const data = draft(track); setBusy(track.id); const response = await fetch(`/api/admin/tracks/${track.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: data.title, artist: data.artist, album: data.album, trackNumber: data.track_number, isActive: data.is_active }) }); if (!response.ok) setMessage(await errorText(response)); else { setTracks((items) => items.map((item) => item.id === track.id ? { ...item, ...data } : item)); setDrafts((items) => { const next = { ...items }; delete next[track.id]; return next; }); setMessage("Đã lưu thay đổi."); router.refresh(); } setBusy(null); }
  async function remove(track: Track) { if (!window.confirm(`Xóa “${track.title}”? File Storage sẽ bị xóa trước và không thể hoàn tác.`)) return; setBusy(track.id); const response = await fetch(`/api/admin/tracks/${track.id}`, { method: "DELETE" }); if (!response.ok) setMessage(await errorText(response)); else { setTracks((items) => items.filter((item) => item.id !== track.id)); setMessage("Đã xóa bài hát và file Storage."); router.refresh(); } setBusy(null); }

  return <div className="admin-stack"><section className="admin-panel"><div className="section-title"><div><p className="eyebrow">MUSIC LIBRARY</p><h1>Tải nhiều bài hát</h1></div><span>{tracks.length} bài trong thư viện</span></div><label className="bulk-picker">Chọn MP3<input type="file" accept="audio/mpeg,.mp3" multiple onChange={(event) => { void chooseFiles(event.target.files); event.currentTarget.value = ""; }} /></label><p className="bulk-hint">Có thể chọn nhiều file cùng lúc. Ứng dụng cố đọc ID3 title, artist, album và số thứ tự; hãy kiểm tra/chỉnh sửa trước khi tải.</p>{queue.length > 0 && <><div className="bulk-queue">{queue.map((item) => <article className={`bulk-item bulk-${item.status}`} key={item.id}><div className="bulk-file"><strong>{item.file.name}</strong><small>{(item.file.size / 1024 / 1024).toFixed(1)} MB · {item.status === "uploading" ? "Đang tải…" : item.status === "done" ? "Đã xong" : item.error ?? "Sẵn sàng"}</small></div><div className="edit-grid bulk-fields"><label>Title<input value={item.title} disabled={item.status === "uploading" || item.status === "done"} onChange={(e) => changeQueue(item.id, "title", e.target.value)} /></label><label>Artist<input value={item.artist} disabled={item.status === "uploading" || item.status === "done"} onChange={(e) => changeQueue(item.id, "artist", e.target.value)} /></label><label>Album<input value={item.album} disabled={item.status === "uploading" || item.status === "done"} onChange={(e) => changeQueue(item.id, "album", e.target.value)} /></label><label>#<input type="number" min="1" value={item.track_number} disabled={item.status === "uploading" || item.status === "done"} onChange={(e) => changeQueue(item.id, "track_number", e.target.value)} /></label><label className="check-label"><input type="checkbox" checked={item.is_active} disabled={item.status === "uploading" || item.status === "done"} onChange={(e) => changeQueue(item.id, "is_active", e.target.checked)} />Phát công khai</label></div><button className="icon-button queue-remove" disabled={item.status === "uploading"} onClick={() => setQueue((items) => items.filter((entry) => entry.id !== item.id))} aria-label={`Bỏ ${item.file.name}`}><X size={17}/></button></article>)}</div><div className="bulk-actions"><button className="secondary-button" disabled={busy === "upload"} onClick={() => setQueue((items) => items.filter((item) => item.status !== "done"))}>Xóa bài đã tải</button><button className="primary-button" disabled={busy === "upload"} onClick={() => void uploadQueue()}>{busy === "upload" ? <LoaderCircle className="spin" size={18}/> : <Upload size={18}/>}Tải {queue.filter((item) => item.status !== "done").length} bài</button></div></>}</section><section className="admin-panel"><div className="section-title"><h2>Danh sách</h2><label className="search"><Search size={17}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm title hoặc artist" /></label></div><div className="track-admin-list">{visible.map((track) => { const data = draft(track); return <article className="track-card" key={track.id}><div className="card-meta"><span>#{track.track_number}</span><code>{track.storage_path}</code><time>{new Date(track.created_at).toLocaleDateString("vi-VN")}</time></div><div className="edit-grid"><label>Title<input value={data.title} onChange={(e) => change(track, "title", e.target.value)} /></label><label>Artist<input value={data.artist} onChange={(e) => change(track, "artist", e.target.value)} /></label><label>Album<input value={data.album} onChange={(e) => change(track, "album", e.target.value)} /></label><label>#<input type="number" min="1" value={data.track_number} onChange={(e) => change(track, "track_number", e.target.value)} /></label><label className="check-label"><input type="checkbox" checked={data.is_active} onChange={(e) => change(track, "is_active", e.target.checked)} />{data.is_active ? "Đang hoạt động" : "Đang ẩn"}</label></div><div className="card-actions"><button className="secondary-button" disabled={busy === track.id} onClick={() => void save(track)}><Save size={16}/>Lưu</button><button className="danger-button" disabled={busy === track.id} onClick={() => void remove(track)}><Trash2 size={16}/>Xóa</button></div></article>})}{visible.length === 0 && <div className="empty">Không có bài hát phù hợp.</div>}</div></section>{message && <p className="toast" role="status">{message}</p>}</div>;
}
