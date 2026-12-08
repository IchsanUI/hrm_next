"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";

import {
  markNotificationReadAction,
  markAllNotificationsReadAction,
} from "@/server/actions/notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getNotificationIcon } from "@/lib/notification-icon";
import type { NotificationItem } from "@/components/notifications-menu";

// Daftar notifikasi. `embedded` = dipakai sebagai tab di halaman Pengumuman
// (judul halaman disediakan induknya); tanpa itu tampil mandiri dengan judul.
export function NotificationsPageContent({
  notifications,
  embedded = false,
}: {
  notifications: NotificationItem[];
  embedded?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {embedded ? (
          <p className="text-sm text-muted-foreground">
            {unreadCount > 0 ? (
              <>
                <strong className="text-foreground">{unreadCount}</strong> belum dibaca dari {notifications.length} notifikasi terakhir.
              </>
            ) : (
              "Semua notifikasi sudah dibaca."
            )}
          </p>
        ) : (
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">Notifikasi</h1>
              {unreadCount > 0 ? <Badge variant="secondary">{unreadCount} belum dibaca</Badge> : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Semua notifikasi yang pernah Anda terima.</p>
          </div>
        )}
        <Button
          variant="outline"
          size="sm"
          disabled={unreadCount === 0 || isPending}
          onClick={() => startTransition(() => markAllNotificationsReadAction())}
        >
          <CheckCheck className="size-3.5" />
          Tandai semua dibaca
        </Button>
      </div>

      {notifications.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border bg-card py-14 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Bell className="size-5" />
          </span>
          <p className="text-sm font-medium">Belum ada notifikasi</p>
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {notifications.map((item) => {
            const markRead = () => startTransition(() => markNotificationReadAction(item.id));
            const ItemIcon = getNotificationIcon(item.title);

            const content = (
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full",
                    item.isRead ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
                  )}
                >
                  <ItemIcon className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className={cn("text-sm", item.isRead ? "font-medium" : "font-semibold")}>{item.title}</p>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      {!item.isRead ? <span aria-label="Belum dibaca" className="size-2 rounded-full bg-primary" /> : null}
                      {item.createdAt}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{item.message}</p>
                </div>
              </div>
            );

            const rowClass = cn(
              "block px-4 py-3.5 transition-colors hover:bg-muted/50",
              !item.isRead && "bg-primary/5",
            );

            return (
              <li key={item.id}>
                {item.link ? (
                  <Link href={item.link} className={rowClass} onClick={markRead}>
                    {content}
                  </Link>
                ) : (
                  <div role="button" tabIndex={0} onClick={markRead} className={cn(rowClass, "cursor-pointer")}>
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
