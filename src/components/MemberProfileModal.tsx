"use client";

import React, { useEffect, useState } from "react";
import { Award, Ban, Flag, Lock, MessageCircle, Sparkles, X } from "lucide-react";

interface MemberProfileModalProps {
  memberId: string;
  onClose: () => void;
  onOpenChat: (chatId: string) => void;
  onBlockedUser?: () => void;
}

interface MemberData {
  id: string;
  displayName: string;
  bio: string | null;
  avatarColor: string | null;
  trainingExperience: string;
  progressMetrics: { id: string; metricType: string; value: number; unit: string; notes: string | null }[];
  communityPosts: { id: string; contentText: string; mediaUrl: string | null; mediaType: string }[];
  selfies: { id: string; weekNumber: number; imageUrl: string; caption: string | null }[];
}

export function MemberProfileModal({
  memberId,
  onClose,
  onOpenChat,
  onBlockedUser,
}: MemberProfileModalProps) {
  const [member, setMember] = useState<MemberData | null>(null);
  const [isSelf, setIsSelf] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [usedChats, setUsedChats] = useState(0);
  const [maxFreeChats, setMaxFreeChats] = useState(10);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [modFeedback, setModFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/members/${encodeURIComponent(memberId)}`);
        if (!res.ok) return;
        const data = await res.json();
        setMember(data.member);
        setIsSelf(Boolean(data.isSelf));
        if (data.dmQuota) {
          setLimitReached(Boolean(data.dmQuota.limitReached));
          setUsedChats(data.dmQuota.usedChats ?? 0);
          setMaxFreeChats(data.dmQuota.maxFreeChats ?? 10);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [memberId]);

  async function handleStartMessage() {
    const res = await fetch("/api/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientId: memberId }),
    });
    const data = await res.json();
    if (res.status === 402 || data.limitReached) {
      setShowUpgradeModal(true);
      return;
    }
    if (res.ok && data.chat?.id) {
      onOpenChat(data.chat.id);
    }
  }

  async function handleProUnlock() {
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sandbox_unlock" }),
    });
    if (res.ok) {
      setShowUpgradeModal(false);
      setLimitReached(false);
      await handleStartMessage();
    }
  }

  async function handleReportUser() {
    const res = await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "report",
        targetType: "user",
        targetId: memberId,
        reason: "User reported from member profile",
      }),
    });
    const data = await res.json();
    if (res.ok) setModFeedback(data.message);
  }

  async function handleBlockUser() {
    const res = await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "block", targetUserId: memberId }),
    });
    if (res.ok) {
      onBlockedUser?.();
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Member Profile"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-[#121214] p-5 text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="text-base font-bold text-white">Member Profile</h2>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-zinc-300"
            aria-label="Close member profile"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading || !member ? (
          <p className="py-10 text-center text-xs text-zinc-400">Loading profile...</p>
        ) : (
          <div className="mt-4 space-y-5">
            <div className="flex items-center gap-3">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-full text-xl font-black text-white"
                style={{ backgroundColor: member.avatarColor || "#E10600" }}
              >
                {member.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">{member.displayName}</h3>
                <p className="text-xs capitalize text-zinc-400">
                  {member.trainingExperience} level
                </p>
                {member.bio && <p className="mt-1 text-xs text-zinc-300">{member.bio}</p>}
              </div>
            </div>

            {!isSelf && (
              <div className="space-y-2">
                <button
                  onClick={handleStartMessage}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E10600] py-3 text-sm font-bold text-white hover:bg-[#ff1e17]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {limitReached
                      ? `Message (Free Limit ${usedChats}/${maxFreeChats} Reached)`
                      : `Message (${usedChats}/${maxFreeChats} Free Chats Used)`}
                  </span>
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={handleReportUser}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 py-2 text-xs font-semibold text-zinc-300 hover:text-amber-300"
                  >
                    <Flag className="h-3.5 w-3.5" /> Report User
                  </button>
                  <button
                    onClick={handleBlockUser}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 py-2 text-xs font-semibold text-red-400 hover:bg-red-950/30"
                  >
                    <Ban className="h-3.5 w-3.5" /> Block User
                  </button>
                </div>
              </div>
            )}

            {modFeedback && (
              <p className="rounded-lg border border-emerald-800 bg-emerald-950/40 p-2 text-xs text-emerald-200">
                {modFeedback}
              </p>
            )}

            {showUpgradeModal && (
              <div className="space-y-2.5 rounded-2xl border border-amber-600 bg-amber-950/60 p-4 text-xs text-amber-100">
                <div className="flex items-center gap-1.5 font-bold text-amber-300">
                  <Lock className="h-4 w-4" />
                  <span>10 Free Individual Chats Limit Reached</span>
                </div>
                <p>
                  You have used all {maxFreeChats} free 1-on-1 DM threads. Existing {maxFreeChats}{" "}
                  chats remain open, and Community / Squads remain 100% free and unlimited!
                </p>
                <button
                  onClick={handleProUnlock}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#E10600] py-2.5 font-bold text-white hover:bg-[#ff1e17]"
                >
                  <Sparkles className="h-4 w-4" /> Unlock Everything Ad-Free — ₹99/mo
                </button>
                <button
                  onClick={async () => {
                    const r = await fetch("/api/payments", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "claim_rewarded_ad", rewardType: "extra_chat" }),
                    });
                    if (r.ok) {
                      setShowUpgradeModal(false);
                      setLimitReached(false);
                      setMaxFreeChats((m) => m + 1);
                      await handleStartMessage();
                    }
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 py-2 font-semibold text-zinc-200 hover:bg-zinc-800"
                >
                  Watch Short Rewarded Ad (+1 Extra DM Chat)
                </button>
              </div>
            )}

            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase text-zinc-400">
                <Award className="h-4 w-4 text-amber-400" /> Public PRs
              </h4>
              {member.progressMetrics.length === 0 ? (
                <p className="mt-1 text-xs text-zinc-500">No public PRs logged yet.</p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {member.progressMetrics.map((pr) => (
                    <div
                      key={pr.id}
                      className="flex justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                    >
                      <span className="capitalize text-zinc-300">
                        {pr.notes || pr.metricType.replace("_", " ")}
                      </span>
                      <span className="font-bold text-white">
                        {pr.value} {pr.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-zinc-400">
                Public Broadcasted Selfies
              </h4>
              {member.selfies.length === 0 ? (
                <p className="mt-1 text-xs text-zinc-500">
                  No broadcasted selfies shared publicly.
                </p>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {member.selfies.map((s) => (
                    <img
                      key={s.id}
                      src={s.imageUrl}
                      alt={s.caption || "Broadcasted progress selfie"}
                      className="h-28 w-full rounded-lg border border-zinc-800 object-cover"
                    />
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-zinc-400">Community Posts</h4>
              {member.communityPosts.length === 0 ? (
                <p className="mt-1 text-xs text-zinc-500">No community posts yet.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {member.communityPosts.slice(0, 4).map((p) => (
                    <div
                      key={p.id}
                      className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-200"
                    >
                      {p.contentText}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
