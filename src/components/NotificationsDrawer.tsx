"use client";

import React from "react";
import { Bell, CheckCheck, X } from "lucide-react";

export interface NotificationDTO {
  id: string;
  type: "pr_upgrade" | "body_pic" | "selfie_private" | "selfie_broadcast";
  title: string;
  body: string;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationsDrawerProps {
  notifications: NotificationDTO[];
  onClose: () => void;
  onMarkAllRead: () => Promise<void>;
  onTapNotification: (notif: NotificationDTO) => Promise<void>;
}

export function NotificationsDrawer({
  notifications,
  onClose,
  onMarkAllRead,
  onTapNotification,
}: NotificationsDrawerProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-[#121214] text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#E10600]" />
            <h2 className="text-base font-bold text-white">Motivational Alerts</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onMarkAllRead}
              className="flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-zinc-300 hover:text-white"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Read all
            </button>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-zinc-300"
              aria-label="Close notifications"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {notifications.length === 0 ? (
            <p className="py-12 text-center text-xs text-zinc-400">
              No notifications yet. Log a PR or check-in selfie to get started!
            </p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => onTapNotification(n)}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  n.isRead
                    ? "border-zinc-800 bg-zinc-950 text-zinc-300"
                    : "border-[#E10600]/60 bg-[#E10600]/10 text-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold">{n.title}</p>
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-[#E10600]" />}
                </div>
                <p className="mt-1 text-xs leading-relaxed">{n.body}</p>
                <p className="mt-1.5 text-[10px] text-zinc-500">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
