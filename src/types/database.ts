export type Role = "admin" | "listener";

export type Profile = {
  id: string;
  display_name: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Track = {
  id: string;
  title: string;
  artist: string;
  album: string;
  track_number: number;
  storage_path: string;
  cover_path: string | null;
  duration_seconds: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type PublicTrack = Omit<Track, "storage_path" | "cover_path">;
