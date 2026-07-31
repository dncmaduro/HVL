"use client";

import { create } from "zustand";
import type { PublicTrack } from "@/types/database";

export type RepeatMode = "off" | "all" | "one";

type PlayerState = {
  queue: PublicTrack[];
  catalog: PublicTrack[];
  hasInitializedQueue: boolean;
  currentTrack: PublicTrack | null;
  currentIndex: number;
  isPlaying: boolean;
  isLoading: boolean;
  volume: number;
  isMuted: boolean;
  duration: number;
  currentTime: number;
  error: string | null;
  repeatMode: RepeatMode;
  isShuffle: boolean;
  setQueue: (queue: PublicTrack[]) => void;
  setCatalog: (catalog: PublicTrack[]) => void;
  initializeQueue: (queue: PublicTrack[]) => void;
  addToQueue: (track: PublicTrack) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  moveQueueItem: (from: number, to: number) => void;
  playTrack: (track: PublicTrack, index: number) => void;
  setPlaying: (value: boolean) => void;
  setLoading: (value: boolean) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  setDuration: (value: number) => void;
  setCurrentTime: (value: number) => void;
  setError: (error: string | null) => void;
  cycleRepeatMode: () => void;
  toggleShuffle: () => void;
  stop: () => void;
  reset: () => void;
};

const initial = {
  queue: [] as PublicTrack[], catalog: [] as PublicTrack[], hasInitializedQueue: false, currentTrack: null as PublicTrack | null, currentIndex: -1,
  isPlaying: false, isLoading: false, volume: 0.8, isMuted: false,
  duration: 0, currentTime: 0, error: null as string | null, repeatMode: "off" as RepeatMode, isShuffle: false,
};

export const usePlayerStore = create<PlayerState>((set) => ({
  ...initial,
  setQueue: (queue) => set({ queue, hasInitializedQueue: true }),
  setCatalog: (catalog) => set({ catalog }),
  initializeQueue: (queue) => set((state) => state.hasInitializedQueue ? state : { queue, hasInitializedQueue: true }),
  addToQueue: (track) => set((state) => ({ queue: [...state.queue, track] })),
  removeFromQueue: (index) => set((state) => {
    if (index < 0 || index >= state.queue.length) return state;
    const queue = state.queue.filter((_, queueIndex) => queueIndex !== index);
    const currentIndex = index < state.currentIndex ? state.currentIndex - 1 : index === state.currentIndex ? index - 1 : state.currentIndex;
    return { queue, currentIndex };
  }),
  clearQueue: () => set({ queue: [], currentIndex: -1 }),
  moveQueueItem: (from, to) => set((state) => {
    if (from < 0 || to < 0 || from >= state.queue.length || to >= state.queue.length || from === to) return state;
    const queue = [...state.queue]; const [item] = queue.splice(from, 1); queue.splice(to, 0, item);
    let currentIndex = state.currentIndex;
    if (currentIndex === from) currentIndex = to;
    else if (from < currentIndex && to >= currentIndex) currentIndex -= 1;
    else if (from > currentIndex && to <= currentIndex) currentIndex += 1;
    return { queue, currentIndex };
  }),
  playTrack: (currentTrack, currentIndex) => set({ currentTrack, currentIndex, error: null, currentTime: 0, duration: 0 }),
  setPlaying: (isPlaying) => set({ isPlaying }),
  setLoading: (isLoading) => set({ isLoading }),
  setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)), isMuted: false }),
  toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),
  setDuration: (duration) => set({ duration: Number.isFinite(duration) ? duration : 0 }),
  setCurrentTime: (currentTime) => set({ currentTime: Number.isFinite(currentTime) ? currentTime : 0 }),
  setError: (error) => set({ error, isLoading: false }),
  cycleRepeatMode: () => set((state) => ({ repeatMode: state.repeatMode === "off" ? "all" : state.repeatMode === "all" ? "one" : "off" })),
  toggleShuffle: () => set((state) => ({ isShuffle: !state.isShuffle })),
  stop: () => set({ isPlaying: false, isLoading: false, currentTime: 0, duration: 0 }),
  reset: () => set(initial),
}));
