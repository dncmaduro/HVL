"use client";

import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import { usePlayerStore } from "@/stores/player-store";
import type { PublicTrack } from "@/types/database";

type AudioControls = {
  start: (track: PublicTrack, index: number) => Promise<void>;
  toggle: () => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  warmTracks: () => Promise<void>;
  teardown: () => void;
};
const AudioContext = createContext<AudioControls | null>(null);

const formatError = (message: string) => message || "Không thể phát bài hát này.";

export function AudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const tokenRef = useRef(0);
  const signedUrlsRef = useRef(new Map<string, { url: string; expiresAt: number }>());
  const prefetchingTrackIdsRef = useRef(new Set<string>());
  const storeRef = useRef(usePlayerStore.getState());

  useEffect(() => usePlayerStore.subscribe((state) => { storeRef.current = state; }), []);

  const updateMediaSession = useCallback((track: PublicTrack | null) => {
    if (!track || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title, artist: track.artist, album: track.album,
      artwork: [{ src: "/icon.svg", sizes: "512x512", type: "image/svg+xml" }],
    });
  }, []);

  const prefetchUpcomingTracks = useCallback(async () => {
    const state = storeRef.current;
    const upcoming = state.queue.filter((_, index) => index !== state.currentIndex);

    const now = Date.now();
    const seenTrackIds = new Set<string>();
    const tracksToFetch = upcoming.filter((track) => {
      if (seenTrackIds.has(track.id)) return false;
      seenTrackIds.add(track.id);
      const cached = signedUrlsRef.current.get(track.id);
      return (!cached || cached.expiresAt <= now + 60_000) && !prefetchingTrackIdsRef.current.has(track.id);
    });

    await Promise.all(tracksToFetch.map(async (track) => {
      prefetchingTrackIdsRef.current.add(track.id);
      try {
        const response = await fetch(`/api/tracks/${track.id}/play`, { cache: "no-store" });
        const payload = await response.json() as { url?: string; expiresIn?: number };
        if (!response.ok || !payload.url) return;
        signedUrlsRef.current.set(track.id, { url: payload.url, expiresAt: Date.now() + ((payload.expiresIn ?? 20 * 60) * 1000) });
      } catch {
        // The normal playback request remains the fallback if preloading is interrupted in background.
      } finally {
        prefetchingTrackIdsRef.current.delete(track.id);
      }
    }));
  }, []);

  const warmTracks = useCallback(async () => {
    try {
      const response = await fetch("/api/tracks/preload", { cache: "no-store" });
      const payload = await response.json() as { tracks?: Array<{ id: string; url: string; expiresIn: number }> };
      if (!response.ok || !payload.tracks) return;
      const now = Date.now();
      payload.tracks.forEach((track) => signedUrlsRef.current.set(track.id, { url: track.url, expiresAt: now + track.expiresIn * 1000 }));
    } catch {
      // Playback still works by requesting a URL on demand.
    }
  }, []);

  useEffect(() => usePlayerStore.subscribe((state, previousState) => {
    storeRef.current = state;
    if (state.queue !== previousState.queue || state.currentIndex !== previousState.currentIndex || state.repeatMode !== previousState.repeatMode) {
      void prefetchUpcomingTracks();
    }
  }), [prefetchUpcomingTracks]);

  const start = useCallback(async (track: PublicTrack, index: number) => {
    const token = ++tokenRef.current;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const state = storeRef.current;
    state.playTrack(track, index);
    state.setLoading(true);
    updateMediaSession(track);
    try {
      const cached = signedUrlsRef.current.get(track.id);
      let url: string;
      if (cached && cached.expiresAt > Date.now() + 30_000) {
        url = cached.url;
        signedUrlsRef.current.delete(track.id);
      } else {
        const response = await fetch(`/api/tracks/${track.id}/play`, { signal: controller.signal, cache: "no-store" });
        const payload = await response.json() as { url?: string; error?: string };
        if (!response.ok || !payload.url) throw new Error(payload.error ?? "Không lấy được đường dẫn phát.");
        url = payload.url;
      }
      if (token !== tokenRef.current) return;
      const audio = audioRef.current;
      if (!audio) throw new Error("Trình phát chưa sẵn sàng.");
      audio.src = url;
      audio.load();
      await audio.play();
      // A signed URL can be preloaded without being played, so only record a listen
      // after the browser confirms that playback has actually started.
      void fetch(`/api/tracks/${track.id}/listens`, { method: "POST", cache: "no-store", keepalive: true }).catch(() => {
        // Playback must not be interrupted if statistics are temporarily unavailable.
      });
      void prefetchUpcomingTracks();
    } catch (error) {
      if (controller.signal.aborted || token !== tokenRef.current) return;
      storeRef.current.setError(formatError(error instanceof Error ? error.message : ""));
    } finally {
      if (token === tokenRef.current) storeRef.current.setLoading(false);
    }
  }, [prefetchUpcomingTracks, updateMediaSession]);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    const state = storeRef.current;
    if (!audio) return;
    if (!state.currentTrack) {
      if (state.queue[0]) await start(state.queue[0], 0);
      return;
    }
    try {
      if (audio.paused) await audio.play(); else audio.pause();
    } catch (error) { state.setError(formatError(error instanceof Error ? error.message : "")); }
  }, [start]);

  const next = useCallback(async () => {
    const state = storeRef.current;
    if (!state.queue.length) return;
    let nextIndex = state.currentIndex + 1;
    if (state.isShuffle && state.queue.length > 1) {
      const choices = state.queue.map((_, index) => index).filter((index) => index !== state.currentIndex);
      nextIndex = choices[Math.floor(Math.random() * choices.length)] ?? -1;
    } else if (nextIndex >= state.queue.length && state.repeatMode === "all") nextIndex = 0;
    if (nextIndex >= 0 && nextIndex < state.queue.length) await start(state.queue[nextIndex], nextIndex);
    else { audioRef.current?.pause(); state.stop(); }
  }, [start]);

  const advanceAfterEnd = useCallback(async () => {
    const state = storeRef.current;
    const audio = audioRef.current;
    if (state.currentIndex < 0) {
      if (!state.queue.length) { audio?.pause(); state.stop(); return; }
      const index = state.isShuffle && state.queue.length > 1 ? Math.floor(Math.random() * state.queue.length) : 0;
      await start(state.queue[index], index);
      return;
    }
    const completedIndex = state.currentIndex;
    state.removeFromQueue(completedIndex);
    const updated = usePlayerStore.getState();
    if (!updated.queue.length) {
      if (updated.repeatMode === "all" && updated.catalog.length) {
        updated.setQueue(updated.catalog);
        const regenerated = usePlayerStore.getState();
        await start(regenerated.queue[0], 0);
        return;
      }
      audio?.pause(); updated.stop(); return;
    }
    const nextIndex = updated.isShuffle && updated.queue.length > 1
      ? Math.floor(Math.random() * updated.queue.length)
      : Math.min(completedIndex, updated.queue.length - 1);
    await start(updated.queue[nextIndex], nextIndex);
  }, [start]);

  const previous = useCallback(async () => {
    const state = storeRef.current;
    if (state.currentTime > 3 && audioRef.current) { audioRef.current.currentTime = 0; return; }
    const previousIndex = state.currentIndex > 0 ? state.currentIndex - 1 : state.repeatMode === "all" ? state.queue.length - 1 : -1;
    if (previousIndex >= 0) await start(state.queue[previousIndex], previousIndex);
  }, [start]);

  const seek = useCallback((time: number) => { if (audioRef.current) audioRef.current.currentTime = time; }, []);
  const setVolume = useCallback((volume: number) => {
    const audio = audioRef.current; if (!audio) return;
    audio.volume = volume; audio.muted = false; storeRef.current.setVolume(volume);
  }, []);
  const toggleMute = useCallback(() => {
    const audio = audioRef.current; if (!audio) return;
    audio.muted = !audio.muted; storeRef.current.toggleMute();
  }, []);
  const teardown = useCallback(() => {
    requestRef.current?.abort(); tokenRef.current += 1; signedUrlsRef.current.clear(); prefetchingTrackIdsRef.current.clear();
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.removeAttribute("src"); audio.load(); }
    storeRef.current.reset();
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto"; audio.setAttribute("playsinline", "");
    audio.volume = storeRef.current.volume;
    audioRef.current = audio;
    const onPlay = () => { storeRef.current.setPlaying(true); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing"; };
    const onPause = () => { storeRef.current.setPlaying(false); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused"; };
    const onTime = () => {
      storeRef.current.setCurrentTime(audio.currentTime);
      if ("mediaSession" in navigator && Number.isFinite(audio.duration) && audio.duration > 0) {
        try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate }); } catch { /* unsupported position state */ }
      }
    };
    const onMeta = () => storeRef.current.setDuration(audio.duration);
    const onWaiting = () => storeRef.current.setLoading(true);
    const onCanPlay = () => storeRef.current.setLoading(false);
    const onError = () => storeRef.current.setError("File nhạc không tồn tại hoặc không thể phát.");
    audio.addEventListener("play", onPlay); audio.addEventListener("pause", onPause); audio.addEventListener("timeupdate", onTime);
    const onEnded = () => {
      if (storeRef.current.repeatMode === "one") { audio.currentTime = 0; void audio.play(); return; }
      void advanceAfterEnd();
    };
    audio.addEventListener("durationchange", onMeta); audio.addEventListener("loadedmetadata", onMeta); audio.addEventListener("ended", onEnded);
    audio.addEventListener("waiting", onWaiting); audio.addEventListener("canplay", onCanPlay); audio.addEventListener("error", onError);
    if ("mediaSession" in navigator) {
      const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
        ["play", () => { void toggle(); }], ["pause", () => audio.pause()], ["previoustrack", () => { void previous(); }],
        ["nexttrack", () => { void next(); }], ["seekbackward", (d) => seek(Math.max(0, audio.currentTime - (d.seekOffset ?? 10)))],
        ["seekforward", (d) => seek(Math.min(audio.duration || Infinity, audio.currentTime + (d.seekOffset ?? 10)))],
        ["seekto", (d) => { if (d.seekTime !== undefined) seek(d.seekTime); }],
      ];
      handlers.forEach(([action, handler]) => navigator.mediaSession.setActionHandler(action, handler));
    }
    return () => {
      requestRef.current?.abort(); audio.pause(); audio.remove(); audioRef.current = null;
      audio.removeEventListener("play", onPlay); audio.removeEventListener("pause", onPause); audio.removeEventListener("timeupdate", onTime); audio.removeEventListener("ended", onEnded);
    };
  }, [advanceAfterEnd, next, previous, seek, toggle]);

  return <AudioContext.Provider value={{ start, toggle, next, previous, seek, setVolume, toggleMute, warmTracks, teardown }}>{children}</AudioContext.Provider>;
}

export function useAudioControls() {
  const controls = useContext(AudioContext);
  if (!controls) throw new Error("useAudioControls must be used inside AudioProvider");
  return controls;
}
