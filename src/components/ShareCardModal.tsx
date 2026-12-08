"use client";

import React, { useEffect, useRef } from "react";
import { Download, Share2, X } from "lucide-react";

interface ShareCardModalProps {
  displayName: string;
  streakCount: number;
  milestoneLabel: string;
  prLabel?: string | null;
  broadcastedSelfieUrl?: string | null;
  onClose: () => void;
}

export function ShareCardModal({
  displayName,
  streakCount,
  milestoneLabel,
  prLabel,
  broadcastedSelfieUrl,
  onClose,
}: ShareCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const drawCard = (img?: HTMLImageElement) => {
      // Background 9:16
      ctx.fillStyle = "#050505";
      ctx.fillRect(0, 0, 540, 960);

      // Accent gradient bar
      ctx.fillStyle = "#E10600";
      ctx.fillRect(0, 0, 540, 18);

      // Brand header
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 40px system-ui, sans-serif";
      ctx.fillText("COREPULSE 8", 40, 95);

      ctx.fillStyle = "#a1a1aa";
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.fillText("CONSISTENCY OVER HYPE", 40, 130);

      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(40, 170, 460, 320, 20);
        ctx.clip();
        ctx.drawImage(img, 40, 170, 460, 320);
        ctx.restore();
      } else {
        ctx.fillStyle = "#121214";
        ctx.fillRect(40, 180, 460, 260);
        ctx.strokeStyle = "#27272a";
        ctx.lineWidth = 3;
        ctx.strokeRect(40, 180, 460, 260);

        ctx.fillStyle = "#E10600";
        ctx.font = "900 68px system-ui, sans-serif";
        ctx.fillText(`${streakCount} DAY`, 70, 290);
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 32px system-ui, sans-serif";
        ctx.fillText("REST-PROTECTED STREAK", 70, 345);
      }

      // Milestone box
      ctx.fillStyle = "#18181b";
      ctx.fillRect(40, 530, 460, 210);
      ctx.fillStyle = "#E10600";
      ctx.fillRect(40, 530, 10, 210);

      ctx.fillStyle = "#a1a1aa";
      ctx.font = "700 20px system-ui, sans-serif";
      ctx.fillText(displayName.toUpperCase(), 72, 580);

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 30px system-ui, sans-serif";
      ctx.fillText(milestoneLabel.slice(0, 28), 72, 635);

      ctx.fillStyle = "#34d399";
      ctx.font = "700 22px system-ui, sans-serif";
      ctx.fillText(prLabel || `${streakCount}-Day Active Streak`, 72, 695);

      ctx.fillStyle = "#71717a";
      ctx.font = "600 18px system-ui, sans-serif";
      ctx.fillText("Built with CorePulse 8 • No private selfies included", 40, 900);
    };

    if (broadcastedSelfieUrl) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => drawCard(img);
      img.onerror = () => drawCard();
      img.src = broadcastedSelfieUrl;
    } else {
      drawCard();
    }
  }, [displayName, streakCount, milestoneLabel, prLabel, broadcastedSelfieUrl]);

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "corepulse-milestone-card.png";
    a.click();
  }

  async function handleShare() {
    const canvas = canvasRef.current;
    if (!canvas || !navigator.share) {
      handleDownload();
      return;
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "corepulse-card.png", { type: "image/png" });
      try {
        await navigator.share({
          title: "CorePulse 8 Milestone",
          text: `${milestoneLabel} — ${streakCount}-Day Streak on CorePulse 8!`,
          files: [file],
        });
      } catch {
        handleDownload();
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Shareable 9:16 Story Card"
    >
      <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#121214] p-4">
        <div className="flex items-center justify-between pb-3">
          <h2 className="text-sm font-bold text-white">9:16 Story Summary Card</h2>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-zinc-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            width={540}
            height={960}
            className="h-[360px] w-[202px] rounded-xl border border-zinc-800"
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            onClick={handleDownload}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-bold text-white"
          >
            <Download className="h-4 w-4" /> Save PNG
          </button>
          <button
            onClick={handleShare}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#E10600] py-2.5 text-xs font-bold text-white"
          >
            <Share2 className="h-4 w-4" /> Share Card
          </button>
        </div>
      </div>
    </div>
  );
}
