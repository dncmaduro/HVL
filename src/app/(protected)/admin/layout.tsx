import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/auth/redirects";
export default async function AdminLayout({ children }: { children: React.ReactNode }) { await requireAdminOrRedirect(); return <main className="mx-auto max-w-6xl px-4 pb-36 pt-7 sm:px-7"><div className="admin-tabs"><Link href="/admin/tracks">Bài hát</Link><Link href="/admin/users">Người dùng</Link><Link href="/admin/listens">Lượt nghe</Link></div>{children}</main>; }
