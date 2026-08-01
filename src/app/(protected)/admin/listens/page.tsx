import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";

type RelatedTrack = { title: string; artist: string; album: string; track_number: number };
type RelatedProfile = { display_name: string | null };
type ListenRow = {
  id: number;
  track_id: string;
  user_id: string;
  tracks: RelatedTrack | RelatedTrack[] | null;
  profiles: RelatedProfile | RelatedProfile[] | null;
};
type ListenSummary = { userId: string; userName: string; trackId: string; trackTitle: string; artist: string; album: string; trackNumber: number; count: number };

const one = <T,>(value: T | T[] | null): T | null => Array.isArray(value) ? value[0] ?? null : value;

async function getAllListens() {
  const admin = createAdminClient();
  const rows: ListenRow[] = [];
  const pageSize = 1_000;
  for (let from = 0;; from += pageSize) {
    const { data, error } = await admin
      .from("track_listens")
      .select("id, track_id, user_id, tracks(title, artist, album, track_number), profiles(display_name)")
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw new Error("Không thể tải thống kê lượt nghe.");
    const page = (data ?? []) as ListenRow[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export default async function ListensPage() {
  await requireAdmin();
  const listens = await getAllListens();
  const summaries = new Map<string, ListenSummary>();
  for (const listen of listens) {
    const track = one(listen.tracks);
    const profile = one(listen.profiles);
    if (!track) continue;
    const key = `${listen.user_id}:${listen.track_id}`;
    const existing = summaries.get(key);
    if (existing) existing.count += 1;
    else summaries.set(key, {
      userId: listen.user_id,
      userName: profile?.display_name?.trim() || "Không có tên hiển thị",
      trackId: listen.track_id,
      trackTitle: track.title,
      artist: track.artist,
      album: track.album,
      trackNumber: track.track_number,
      count: 1,
    });
  }
  const entries = [...summaries.values()].sort((a, b) => b.count - a.count || a.userName.localeCompare(b.userName, "vi") || a.trackNumber - b.trackNumber);

  return <div className="admin-stack"><section className="admin-panel"><div className="section-title"><div><p className="eyebrow">LISTENING INSIGHTS</p><h1>Lượt nghe theo người dùng</h1></div><span>{listens.length.toLocaleString("vi-VN")} lượt đã ghi nhận</span></div><p className="admin-description">Mỗi dòng là tổng số lần một người đã bắt đầu phát một bài hát.</p></section><section className="admin-panel"><div className="section-title"><h2>Chi tiết tổng hợp</h2><span>{entries.length.toLocaleString("vi-VN")} cặp người dùng · bài hát</span></div>{entries.length ? <div className="listen-table-wrap"><table className="listen-table"><thead><tr><th>Người dùng</th><th>Bài hát</th><th>Album</th><th>Lượt nghe</th></tr></thead><tbody>{entries.map((entry) => <tr key={`${entry.userId}:${entry.trackId}`}><td>{entry.userName}</td><td><strong>#{entry.trackNumber} · {entry.trackTitle}</strong><br /><small>{entry.artist}</small></td><td>{entry.album}</td><td className="listen-count">{entry.count.toLocaleString("vi-VN")}</td></tr>)}</tbody></table></div> : <div className="empty">Chưa có lượt nghe nào được ghi nhận.</div>}</section></div>;
}
