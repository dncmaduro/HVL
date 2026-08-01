"use client";

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ListMusic, MoreHorizontal, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Trash2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { useAudioControls } from "@/components/player/audio-provider";
import { usePlayerStore } from "@/stores/player-store";
import type { PublicTrack } from "@/types/database";

const fmt = (seconds: number) => `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;

type QueueRowProps = {
  index: number;
  track: PublicTrack;
  isCurrent: boolean;
  onPlay: () => void;
  onRemove: () => void;
};

function QueueRow({ index, track, isCurrent, onPlay, onRemove }: QueueRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: index });
  return <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 2 : "auto" }} className={isDragging ? "queue-dragging" : ""}><div className={`queue-item ${isCurrent ? "queue-current" : ""}`}><button className="queue-drag-handle" aria-label={`Kéo để sắp xếp ${track.title}`} {...attributes} {...listeners}><GripVertical size={17}/></button><button className="queue-select" onClick={onPlay}><span>{index + 1}</span><span className="min-w-0"><strong className="block truncate">{track.title}</strong><small className="block truncate">{track.artist}</small></span>{isCurrent && <span className="queue-playing">Đang phát</span>}</button><button className="icon-button danger-icon" onClick={onRemove} aria-label={`Xóa ${track.title} khỏi hàng đợi`}><Trash2 size={16}/></button></div></li>;
}

export function PlayerShell({ tracks }: { tracks: PublicTrack[] }) {
  const controls = useAudioControls();
  const queue = usePlayerStore((s) => s.queue);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const playing = usePlayerStore((s) => s.isPlaying);
  const loading = usePlayerStore((s) => s.isLoading);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.isMuted);
  const duration = usePlayerStore((s) => s.duration);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const error = usePlayerStore((s) => s.error);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const isShuffle = usePlayerStore((s) => s.isShuffle);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const setQueue = usePlayerStore((s) => s.setQueue);
  const setCatalog = usePlayerStore((s) => s.setCatalog);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const moveQueueItem = usePlayerStore((s) => s.moveQueueItem);
  const cycleRepeatMode = usePlayerStore((s) => s.cycleRepeatMode);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const [isQueueOpen, setQueueOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  useEffect(() => { setCatalog(tracks); }, [setCatalog, tracks]);
  useEffect(() => { void controls.warmTracks(); }, [controls, tracks]);
  const album = tracks[0]?.album ?? "Thư viện của bạn";
  const artist = tracks[0]?.artist ?? "HVL Player";
  const displayTrack = currentTrack ?? queue[0] ?? tracks[0] ?? null;
  const shouldScrollTitle = (displayTrack?.title.length ?? 0) > 24;
  const hasPrevious = currentIndex > 0 || (repeatMode === "all" && queue.length > 1);
  const hasNext = currentIndex < 0 ? queue.length > 0 : queue.length > 1 && (isShuffle || currentIndex < queue.length - 1 || repeatMode === "all");
  const repeatLabel = repeatMode === "one" ? "Lặp lại bài này" : repeatMode === "all" ? "Lặp lại cả album" : "Không lặp lại";
  function playFromLibrary(track: PublicTrack) {
    if (!queue.length) {
      const trackIndex = tracks.findIndex((candidate) => candidate.id === track.id);
      const followingTracks = trackIndex >= 0 ? tracks.slice(trackIndex + 1) : [];
      setQueue(followingTracks);
      if (followingTracks.length) notifyQueue(`Đã tạo hàng đợi với ${followingTracks.length} bài tiếp theo.`);
    }
    void controls.start(track, -1);
  }
  function notifyQueue(message: string) { setQueueNotice(message); window.setTimeout(() => setQueueNotice((current) => current === message ? null : current), 2800); }
  function addTrackToQueue(track: PublicTrack) { addToQueue(track); setOpenMenuId(null); notifyQueue(`Đã thêm “${track.title}” vào hàng đợi.`); }
  function removeQueueItem(index: number, track: PublicTrack) { removeFromQueue(index); notifyQueue(`Đã xóa “${track.title}” khỏi hàng đợi.`); }
  function clearCurrentQueue() { clearQueue(); notifyQueue("Đã xóa toàn bộ hàng đợi."); }
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    moveQueueItem(Number(active.id), Number(over.id));
    notifyQueue("Đã cập nhật thứ tự hàng đợi.");
  }

  return <main className="mx-auto max-w-6xl px-4 pb-56 pt-7 sm:px-7 sm:pb-44">
    <section className="grid gap-8 md:grid-cols-[minmax(230px,0.75fr)_minmax(0,1.4fr)]">
      <div className="space-y-5">
        <div className="artwork grid aspect-square max-w-sm place-items-center rounded-3xl p-8"><div className="disc">♫</div></div>
        <div><p className="eyebrow">ALBUM</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">{album}</h1><p className="mt-2 text-slate-400">{artist} · {tracks.length} bài hát</p></div>
      </div>
      <section aria-label="Danh sách bài hát" className="rounded-3xl border border-white/10 bg-white/[.035] p-3 sm:p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-medium">Danh sách phát</h2><span className="text-sm text-slate-500">{tracks.length} tracks</span></div>
        {tracks.length === 0 ? <div className="empty">Chưa có bài hát khả dụng. Admin có thể tải nhạc ở trang quản trị.</div> : <ol className="divide-y divide-white/5">
          {tracks.map((track) => {
            const active = currentTrack?.id === track.id;
            return <li className={`library-track ${active ? "library-track-active" : ""}`} key={track.id}><button className="track-select" onClick={() => playFromLibrary(track)} aria-label={`Phát ${track.title}`}><span className="track-number">{active && playing ? <span className="pulse">●</span> : track.track_number}</span><span className="min-w-0 text-left"><strong className="block truncate font-medium">{track.title}</strong><small className="block truncate text-slate-500">{track.artist}</small></span><span className="track-album hidden text-sm text-slate-500 sm:block">{track.album}</span></button><span className="track-actions"><button className="icon-button" onClick={() => playFromLibrary(track)} aria-label={`Phát ${track.title}`}><Play size={18} aria-hidden="true" /></button><span className="track-menu-wrap"><button className="icon-button" onClick={() => setOpenMenuId((id) => id === track.id ? null : track.id)} aria-label={`Thao tác với ${track.title}`} aria-expanded={openMenuId === track.id}><MoreHorizontal size={19}/></button>{openMenuId === track.id && <span className="track-menu" role="menu"><button role="menuitem" onClick={() => addTrackToQueue(track)}>Thêm vào hàng đợi</button></span>}</span></span></li>;
          })}
        </ol>}
      </section>
    </section>
    {(error || queueNotice) && <p className="toast" role={error ? "alert" : "status"}>{error ?? queueNotice}</p>}
    {isQueueOpen && <aside className="queue-drawer" aria-label="Hàng đợi phát"><div className="queue-header"><strong>Hàng đợi · {queue.length} bài</strong><span className="queue-header-actions">{queue.length > 0 && <button className="queue-clear" onClick={clearCurrentQueue}>Xóa tất cả</button>}<button className="icon-button" onClick={() => setQueueOpen(false)} aria-label="Đóng hàng đợi">×</button></span></div>{queue.length ? <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}><SortableContext items={queue.map((_, index) => index)} strategy={verticalListSortingStrategy}><ol>{queue.map((track, index) => <QueueRow key={`${track.id}-${index}`} index={index} track={track} isCurrent={currentIndex === index} onPlay={() => { void controls.start(track, index); setQueueOpen(false); }} onRemove={() => removeQueueItem(index, track)} />)}</ol></SortableContext></DndContext> : <div className="queue-empty">Hàng đợi trống. Mở menu … ở bài hát để thêm.</div>}</aside>}
    <section className="bottom-player" aria-label="Trình phát nhạc">
      <div className="player-grid">
        <div className="now-playing"><div className={`title-marquee ${shouldScrollTitle ? "is-scrolling" : ""}`}><strong>{displayTrack?.title ?? "Thư viện nhạc của bạn"}</strong>{shouldScrollTitle && <strong aria-hidden="true">{displayTrack?.title}</strong>}</div><span className="block truncate text-sm text-slate-400">{displayTrack ? `${displayTrack.artist} · ${displayTrack.album}` : "Chọn bài hát để bắt đầu phát"}</span></div>
        <div className="player-primary"><button className="icon-button" onClick={() => void controls.previous()} disabled={!hasPrevious} aria-label="Bài trước"><SkipBack /></button><button className="play-button" onClick={() => { if (!currentTrack && displayTrack) void controls.start(displayTrack, -1); else void controls.toggle(); }} disabled={loading || !displayTrack} aria-label={playing ? "Tạm dừng" : "Phát"}>{loading ? <span className="spinner" /> : playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button><button className="icon-button" onClick={() => void controls.next()} disabled={!hasNext} aria-label="Bài tiếp"><SkipForward /></button></div>
        <div className="progress-row"><span>{fmt(currentTime)}</span><input aria-label="Tiến độ" type="range" min="0" max={duration || 0} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={(e) => controls.seek(Number(e.target.value))} disabled={!currentTrack || !duration}/><span>{fmt(duration)}</span></div>
        <div className="player-tools"><button className={`icon-button ${isShuffle ? "tool-active" : ""}`} onClick={toggleShuffle} aria-label={isShuffle ? "Tắt phát ngẫu nhiên" : "Bật phát ngẫu nhiên"} title="Phát ngẫu nhiên"><Shuffle size={18}/></button><button className={`icon-button ${repeatMode !== "off" ? "tool-active" : ""}`} onClick={cycleRepeatMode} aria-label={repeatLabel} title={repeatLabel}>{repeatMode === "one" ? <Repeat1 size={18}/> : <Repeat size={18}/>}</button><button className={`icon-button ${isQueueOpen ? "tool-active" : ""}`} onClick={() => setQueueOpen((open) => !open)} aria-label="Mở hàng đợi" title="Hàng đợi"><ListMusic size={18}/></button></div>
        <div className="volume"><button className="icon-button" onClick={controls.toggleMute} aria-label={muted ? "Bật tiếng" : "Tắt tiếng"}>{muted || volume === 0 ? <VolumeX /> : <Volume2 />}</button><input aria-label="Âm lượng" type="range" min="0" max="1" step="0.01" value={muted ? 0 : volume} onChange={(e) => controls.setVolume(Number(e.target.value))}/></div>
      </div>
    </section>
  </main>;
}
