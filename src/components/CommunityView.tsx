"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  Flag,
  Image as ImageIcon,
  Link2,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";
import { AdSlot } from "./AdSlot";

const REACTIONS = ["🔥", "💪", "👏", "❤️"] as const;

export interface CommunityAuthor {
  id: string;
  displayName: string;
  avatarColor: string | null;
  trainingExperience: string;
}

export interface CommunityCommentDTO {
  id: string;
  commentText: string;
  createdAt: string;
  user: { id: string; displayName: string; avatarColor: string | null };
}

export interface CommunityPostDTO {
  id: string;
  authorId: string;
  contentText: string;
  mediaUrl: string | null;
  mediaType: "image" | "video" | "none";
  postSource: string;
  createdAt: string;
  author: CommunityAuthor;
  reactionCounts: Record<string, number>;
  totalReactions: number;
  myReaction: string | null;
  comments: CommunityCommentDTO[];
}

interface CommunityViewProps {
  currentUserId: string;
  isEnrolled: boolean;
  isPro?: boolean;
  highlightPostId?: string | null;
  onBackHome: () => void;
  onOpenMemberProfile: (userId: string) => void;
  onOpenMessages: () => void;
  onEnrollPrompt: () => void;
  onOpenPaywall?: () => void;
  onNotificationsChanged: () => void;
}

export function CommunityView({
  currentUserId,
  isEnrolled,
  isPro = false,
  highlightPostId,
  onBackHome,
  onOpenMemberProfile,
  onOpenMessages,
  onEnrollPrompt,
  onOpenPaywall,
  onNotificationsChanged,
}: CommunityViewProps) {
  const [posts, setPosts] = useState<CommunityPostDTO[]>([]);
  const [sort, setSort] = useState<"latest" | "top">("latest");
  const [scope, setScope] = useState<"all" | "squad">("all");
  const [squadName, setSquadName] = useState<string | null>(null);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [showInviteBox, setShowInviteBox] = useState(false);

  const [loading, setLoading] = useState(true);
  const [gateBlocked, setGateBlocked] = useState(false);

  const [contentText, setContentText] = useState("");
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"none" | "image" | "video">("none");
  const [isBodyPic, setIsBodyPic] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const [feedRes, squadRes] = await Promise.all([
        fetch(`/api/community?sort=${sort}&scope=${scope}`),
        fetch("/api/squads"),
      ]);
      if (feedRes.status === 403) {
        setGateBlocked(true);
        setPosts([]);
        return;
      }
      setGateBlocked(false);
      if (feedRes.ok) {
        const data = await feedRes.json();
        setPosts(data.posts ?? []);
        setSquadName(data.squadName ?? null);
      }
      if (squadRes.ok) {
        const sd = await squadRes.json();
        setReferralCode(sd.referralCode ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [sort, scope]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // SSE real-time feed pulse
  useEffect(() => {
    if (!isEnrolled) return;
    let lastPostId: string | null = null;
    const es = new EventSource("/api/stream");
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (lastPostId && parsed.latestPostId && parsed.latestPostId !== lastPostId) {
          loadFeed();
        }
        lastPostId = parsed.latestPostId ?? lastPostId;
      } catch {
        // ignore parse errors
      }
    };
    return () => es.close();
  }, [isEnrolled, loadFeed]);

  function handleFilePick(
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "image" | "video"
  ) {
    setPostError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (kind === "image" && file.size > 4_000_000) {
      setPostError("Image must be under 4 MB (JPEG, PNG, WebP).");
      return;
    }
    if (kind === "video" && file.size > 20_000_000) {
      setPostError("Video must be under 20 MB (MP4/MOV, <= 30s).");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setMediaUrl(String(reader.result || ""));
      setMediaType(kind);
    };
    reader.readAsDataURL(file);
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setPostError(null);
    if (!contentText.trim() && !mediaUrl) {
      setPostError("Write a message or attach an image/video first.");
      return;
    }
    setPosting(true);
    try {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentText,
          mediaUrl,
          mediaType,
          isBodyPic: mediaType === "image" && isBodyPic,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPostError(data.error ?? "Could not publish post.");
        return;
      }
      setContentText("");
      setMediaUrl(null);
      setMediaType("none");
      setIsBodyPic(false);
      await loadFeed();
      onNotificationsChanged();
    } finally {
      setPosting(false);
    }
  }

  async function handleReact(postId: string, emoji: string) {
    await fetch(`/api/community/${encodeURIComponent(postId)}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reactionType: emoji }),
    });
    await loadFeed();
  }

  async function handleAddComment(postId: string) {
    const text = (commentDrafts[postId] ?? "").trim();
    if (!text) return;
    const res = await fetch(`/api/community/${encodeURIComponent(postId)}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentText: text }),
    });
    if (res.ok) {
      setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      await loadFeed();
    }
  }

  async function handleReportPost(postId: string) {
    const res = await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "report",
        targetType: "post",
        targetId: postId,
        reason: "User flagged content for moderation review",
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setReportNotice(data.message);
    }
  }

  async function handleRedeemInvite() {
    setInviteStatus(null);
    const res = await fetch("/api/squads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referralCode: inviteCodeInput }),
    });
    const data = await res.json();
    if (!res.ok) {
      setInviteStatus(data.error ?? "Invalid buddy invite code.");
      return;
    }
    setInviteStatus(
      `Joined ${data.inviterName}'s Micro-Squad! ${data.dmQuotaBlocked ? "(10 free DM limit reached)" : "Buddy DM opened!"}`
    );
    setInviteCodeInput("");
    await loadFeed();
  }

  return (
    <div className="min-h-screen bg-[#050505] pb-20 text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
        <button
          onClick={onBackHome}
          className="flex items-center gap-1 text-sm font-semibold text-[#E10600] hover:underline"
        >
          <ChevronLeft className="h-4 w-4" /> Home
        </button>
        <div className="flex items-center gap-1.5">
          <Users className="h-4 w-4 text-[#E10600]" />
          <h1 className="text-base font-bold text-white">Community</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowInviteBox((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
            aria-label="Buddy Invite Link"
          >
            <Link2 className="h-4 w-4" />
          </button>
          <button
            onClick={onOpenMessages}
            className="flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
            aria-label="Open Direct Messages"
          >
            <MessageCircle className="h-4 w-4 text-[#E10600]" />
            <span>DMs</span>
          </button>
        </div>
      </header>

      {gateBlocked || !isEnrolled ? (
        <div className="m-4 space-y-3 rounded-2xl border border-amber-700 bg-amber-950/50 p-5 text-center">
          <Lock className="mx-auto h-10 w-10 text-amber-300" />
          <h2 className="text-lg font-bold text-white">Enrolled Members Only</h2>
          <p className="text-xs text-amber-100">
            Only users with active programme enrollment can view the Community feed, post updates,
            inspect member profiles, or send Direct Messages.
          </p>
          <button
            onClick={onEnrollPrompt}
            className="rounded-xl bg-[#E10600] px-5 py-2.5 text-xs font-bold text-white"
          >
            Review Enrollment & Onboarding
          </button>
        </div>
      ) : (
        <div className="space-y-4 p-4">
          {/* Squad / All Enrolled + Sort Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#121214] px-3 py-2 text-xs">
            <div className="flex gap-1.5">
              <button
                onClick={() => setScope("all")}
                className={`rounded-full px-3 py-1 font-bold ${
                  scope === "all" ? "bg-[#E10600] text-white" : "bg-zinc-900 text-zinc-300"
                }`}
              >
                All Enrolled
              </button>
              <button
                onClick={() => setScope("squad")}
                className={`rounded-full px-3 py-1 font-bold ${
                  scope === "squad" ? "bg-[#E10600] text-white" : "bg-zinc-900 text-zinc-300"
                }`}
              >
                My Squad {squadName ? `(${squadName.split(" ").pop()})` : ""}
              </button>
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => setSort("latest")}
                className={`rounded px-2 py-0.5 font-semibold ${
                  sort === "latest" ? "bg-zinc-800 text-white" : "text-zinc-400"
                }`}
              >
                Latest
              </button>
              <button
                onClick={() => setSort("top")}
                className={`rounded px-2 py-0.5 font-semibold ${
                  sort === "top" ? "bg-zinc-800 text-white" : "text-zinc-400"
                }`}
              >
                Top
              </button>
            </div>
          </div>

          <p className="flex items-center gap-1.5 px-1 text-[11px] text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Community & Micro-Squad posts/replies are 100% free and unlimited.
          </p>

          {showInviteBox && (
            <div className="space-y-2.5 rounded-2xl border border-zinc-800 bg-[#121214] p-4 text-xs">
              <p className="font-bold text-white">2-Person Buddy Invite (Train Week 1 Together)</p>
              {referralCode && (
                <div className="flex items-center justify-between rounded-lg bg-black px-3 py-2">
                  <span className="font-mono text-emerald-300">/invite/{referralCode}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `${window.location.origin}/invite/${referralCode}`
                      );
                      setInviteStatus("Buddy invite link copied!");
                    }}
                    className="rounded bg-zinc-800 px-2.5 py-1 font-bold text-white"
                  >
                    Copy
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value)}
                  placeholder="Enter buddy code (e.g. CP8-XXXXXX)"
                  className="flex-1 rounded-lg border border-zinc-800 bg-black px-3 py-1.5 text-white"
                />
                <button
                  onClick={handleRedeemInvite}
                  className="rounded-lg bg-[#E10600] px-3 py-1.5 font-bold text-white"
                >
                  Join Buddy
                </button>
              </div>
              {inviteStatus && <p className="text-emerald-300">{inviteStatus}</p>}
            </div>
          )}

          {reportNotice && (
            <p className="rounded-xl border border-emerald-800 bg-emerald-950/50 p-2.5 text-xs text-emerald-200">
              {reportNotice}
            </p>
          )}

          {/* Post Composer */}
          <form
            onSubmit={handlePublish}
            className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-4"
          >
            <textarea
              rows={2}
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              placeholder="Share a win, core tip, PR, or workout check-in with the squad..."
              className="w-full rounded-xl border border-zinc-800 bg-black px-3 py-2.5 text-sm text-white placeholder-zinc-500"
            />

            {mediaUrl && (
              <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-black">
                {mediaType === "image" ? (
                  <img src={mediaUrl} alt="Upload preview" className="max-h-56 w-full object-cover" />
                ) : (
                  <video src={mediaUrl} controls className="max-h-56 w-full" />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMediaUrl(null);
                    setMediaType("none");
                  }}
                  className="absolute right-2 top-2 rounded bg-black/80 px-2 py-1 text-xs text-white"
                >
                  Remove
                </button>
              </div>
            )}

            {mediaType === "image" && (
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={isBodyPic}
                  onChange={(e) => setIsBodyPic(e.target.checked)}
                  className="accent-[#E10600]"
                />
                Tag as public progress / body-pic update (notifies peers)
              </label>
            )}

            {postError && <p className="text-xs text-red-400">{postError}</p>}

            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-900">
                  <ImageIcon className="h-4 w-4 text-sky-400" />
                  <span>Photo</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleFilePick(e, "image")}
                    className="hidden"
                  />
                </label>
                <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-900">
                  <Video className="h-4 w-4 text-purple-400" />
                  <span>Video</span>
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime"
                    onChange={(e) => handleFilePick(e, "video")}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={posting}
                className="flex items-center gap-1.5 rounded-xl bg-[#E10600] px-4 py-2 text-xs font-bold text-white hover:bg-[#ff1e17] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {posting ? "Posting..." : "Post"}
              </button>
            </div>
          </form>

          {/* Feed */}
          {loading ? (
            <div className="space-y-3" aria-label="Loading feed">
              {[0, 1, 2].map((n) => (
                <div key={n} className="animate-pulse space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-4">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-full bg-zinc-800" />
                    <div className="h-3 w-32 rounded bg-zinc-800" />
                  </div>
                  <div className="h-3 w-full rounded bg-zinc-800" />
                  <div className="h-3 w-2/3 rounded bg-zinc-800" />
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <p className="rounded-2xl border border-zinc-800 bg-[#121214] p-6 text-center text-sm text-zinc-400">
              No posts yet in this view. Start the conversation!
            </p>
          ) : (
            <div className="space-y-4 pb-8">
              {posts.map((post, idx) => {
                const isHighlighted = highlightPostId === post.id;
                const showNativeAdAfter = !isPro && (idx + 1) % 6 === 0;
                return (
                  <React.Fragment key={post.id}>
                  <article
                    className={`space-y-3 rounded-2xl border bg-[#121214] p-4 ${
                      isHighlighted ? "border-[#E10600]" : "border-zinc-800"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => onOpenMemberProfile(post.author.id)}
                        className="flex items-center gap-2.5 text-left hover:opacity-90"
                      >
                        <div
                          className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-black text-white"
                          style={{ backgroundColor: post.author.avatarColor || "#E10600" }}
                        >
                          {post.author.displayName.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white hover:underline">
                            {post.author.displayName}
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            {new Date(post.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2">
                        {post.postSource !== "direct" && (
                          <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                            {post.postSource === "selfie_broadcast" ? "Selfie Broadcast" : "PR Update"}
                          </span>
                        )}
                        {post.author.id !== currentUserId && (
                          <button
                            onClick={() => handleReportPost(post.id)}
                            className="text-zinc-500 hover:text-amber-400"
                            aria-label="Report post"
                            title="Report post"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {post.contentText && (
                      <p className="text-sm leading-relaxed text-zinc-100">{post.contentText}</p>
                    )}

                    {post.mediaUrl && post.mediaType === "image" && (
                      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-black">
                        <img
                          src={post.mediaUrl}
                          alt="Community post attachment"
                          className="aspect-[4/5] max-h-96 w-full object-cover"
                        />
                      </div>
                    )}

                    {post.mediaUrl && post.mediaType === "video" && (
                      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-black">
                        <video
                          src={post.mediaUrl}
                          controls
                          className="aspect-video max-h-80 w-full object-contain"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {REACTIONS.map((emoji) => {
                        const count = post.reactionCounts[emoji] ?? 0;
                        const active = post.myReaction === emoji;
                        return (
                          <button
                            key={emoji}
                            onClick={() => handleReact(post.id, emoji)}
                            className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                              active
                                ? "border-[#E10600] bg-[#E10600]/20 text-white"
                                : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                            }`}
                          >
                            <span>{emoji}</span>
                            {count > 0 && <span>{count}</span>}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2 border-t border-zinc-800/80 pt-3">
                      {post.comments.map((c) => (
                        <div key={c.id} className="text-xs">
                          <button
                            onClick={() => onOpenMemberProfile(c.user.id)}
                            className="font-bold text-white hover:underline"
                          >
                            {c.user.displayName}
                          </button>{" "}
                          <span className="text-zinc-300">{c.commentText}</span>
                        </div>
                      ))}

                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={commentDrafts[post.id] ?? ""}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Write a reply..."
                          className="flex-1 rounded-lg border border-zinc-800 bg-black px-3 py-1.5 text-xs text-white"
                        />
                        <button
                          onClick={() => handleAddComment(post.id)}
                          className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-700"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  </article>
                  {showNativeAdAfter && (
                    <AdSlot
                      placement="community_feed"
                      isPro={isPro}
                      onUpgradePro={() => onOpenPaywall?.()}
                    />
                  )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
