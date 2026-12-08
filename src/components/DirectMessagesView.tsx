"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, Image as ImageIcon, Lock, Send } from "lucide-react";

interface ChatListItem {
  id: string;
  peer: { id: string; displayName: string; avatarColor: string | null };
  lastMessage: { content: string; createdAt: string } | null;
}

interface ChatMessageDTO {
  id: string;
  senderId: string;
  content: string;
  mediaUrl: string | null;
  createdAt: string;
  sender: { id: string; displayName: string; avatarColor: string | null };
}

interface DirectMessagesViewProps {
  currentUserId: string;
  initialChatId?: string | null;
  onBackCommunity: () => void;
}

export function DirectMessagesView({
  currentUserId,
  initialChatId,
  onBackCommunity,
}: DirectMessagesViewProps) {
  const [chats, setChats] = useState<ChatListItem[]>([]);
  const [usedChats, setUsedChats] = useState(0);
  const [maxFreeChats, setMaxFreeChats] = useState(10);
  const [activeChatId, setActiveChatId] = useState<string | null>(initialChatId ?? null);
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [peerName, setPeerName] = useState("");
  const [draft, setDraft] = useState("");
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);

  const loadChats = useCallback(async () => {
    const res = await fetch("/api/chats");
    if (!res.ok) return;
    const data = await res.json();
    setChats(data.chats ?? []);
    if (data.quota) {
      setUsedChats(data.quota.usedChats ?? 0);
      setMaxFreeChats(data.quota.maxFreeChats ?? 10);
    }
  }, []);

  const loadMessages = useCallback(async (chatId: string) => {
    const res = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages`);
    if (!res.ok) return;
    const data = await res.json();
    const c = data.chat;
    setMessages(c?.messages ?? []);
    if (c) {
      const peer = c.participant1Id === currentUserId ? c.participant2 : c.participant1;
      setPeerName(peer?.displayName ?? "Chat");
    }
  }, [currentUserId]);

  useEffect(() => {
    loadChats();
  }, [loadChats]);

  useEffect(() => {
    if (activeChatId) {
      loadMessages(activeChatId);
    }
  }, [activeChatId, loadMessages]);

  // SSE real-time DM updates
  useEffect(() => {
    let lastDmId: string | null = null;
    const es = new EventSource("/api/stream");
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (lastDmId && parsed.latestDmId && parsed.latestDmId !== lastDmId) {
          if (activeChatId) loadMessages(activeChatId);
          loadChats();
        }
        lastDmId = parsed.latestDmId ?? lastDmId;
      } catch {
        // ignore
      }
    };
    return () => es.close();
  }, [activeChatId, loadMessages, loadChats]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChatId || (!draft.trim() && !mediaUrl)) return;
    const res = await fetch(`/api/chats/${encodeURIComponent(activeChatId)}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: draft, mediaUrl }),
    });
    if (res.ok) {
      setDraft("");
      setMediaUrl(null);
      await loadMessages(activeChatId);
      await loadChats();
    }
  }

  return (
    <div className="min-h-screen bg-[#050505] pb-16 text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
        <button
          onClick={() => (activeChatId ? setActiveChatId(null) : onBackCommunity())}
          className="flex items-center gap-1 text-sm font-semibold text-[#E10600]"
        >
          <ChevronLeft className="h-4 w-4" /> {activeChatId ? "Inbox" : "Community"}
        </button>
        <h1 className="text-base font-bold text-white">
          {activeChatId ? peerName : "Direct Messages"}
        </h1>
        <span className="rounded-full bg-zinc-900 px-2.5 py-1 text-[11px] font-bold text-zinc-300">
          {usedChats}/{maxFreeChats} Free
        </span>
      </header>

      {!activeChatId ? (
        <div className="space-y-3 p-4">
          <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#121214] p-3 text-xs text-zinc-300">
            <Lock className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              You get <strong>{maxFreeChats} free individual chats</strong>. Community feed &
              replies remain unlimited and free.
            </span>
          </div>

          {chats.length === 0 ? (
            <p className="rounded-xl border border-zinc-800 bg-[#121214] p-6 text-center text-sm text-zinc-400">
              No direct chats yet. Tap any member&apos;s name in Community to start a 1-on-1 chat.
            </p>
          ) : (
            chats.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveChatId(c.id)}
                className="flex w-full items-center gap-3 rounded-xl border border-zinc-800 bg-[#121214] p-3.5 text-left hover:bg-zinc-900"
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-black text-white"
                  style={{ backgroundColor: c.peer.avatarColor || "#E10600" }}
                >
                  {c.peer.displayName.slice(0, 1).toUpperCase()}
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="text-sm font-bold text-white">{c.peer.displayName}</p>
                  <p className="truncate text-xs text-zinc-400">
                    {c.lastMessage?.content || "Tap to open conversation"}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="flex h-[calc(100vh-56px)] flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m) => {
              const mine = m.senderId === currentUserId;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm ${
                      mine ? "bg-[#E10600] text-white" : "bg-zinc-900 text-zinc-100"
                    }`}
                  >
                    {m.mediaUrl && (
                      <img
                        src={m.mediaUrl}
                        alt="DM media"
                        className="mb-2 max-h-48 rounded-lg object-cover"
                      />
                    )}
                    {m.content && <p>{m.content}</p>}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-zinc-900 bg-[#121214] p-3"
          >
            <label className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-zinc-900 text-zinc-300">
              <ImageIcon className="h-4 w-4" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => setMediaUrl(String(reader.result || ""));
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={mediaUrl ? "Image attached — add caption..." : "Type a message..."}
              className="flex-1 rounded-xl border border-zinc-800 bg-black px-3 py-2.5 text-sm text-white"
            />
            <button
              type="submit"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E10600] text-white"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
