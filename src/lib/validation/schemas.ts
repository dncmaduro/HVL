import { z } from "zod";

export const trackSchema = z.object({
  title: z.string().trim().min(1, "Tên bài hát là bắt buộc.").max(180),
  artist: z.string().trim().min(1, "Nghệ sĩ là bắt buộc.").max(180),
  album: z.string().trim().min(1, "Album là bắt buộc.").max(180),
  trackNumber: z.coerce.number().int().positive("Số thứ tự phải là số nguyên dương."),
  isActive: z.boolean(),
});

export const trackUpdateSchema = trackSchema.partial();

export const createUserSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ."),
  password: z.string().min(8, "Mật khẩu cần tối thiểu 8 ký tự.").max(128),
  displayName: z.string().trim().min(1, "Tên hiển thị là bắt buộc.").max(80),
  role: z.enum(["admin", "listener"]),
});

export const updateUserSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  role: z.enum(["admin", "listener"]).optional(),
  isActive: z.boolean().optional(),
});

export const passwordSchema = z.object({ password: z.string().min(8, "Mật khẩu cần tối thiểu 8 ký tự.").max(128) });
