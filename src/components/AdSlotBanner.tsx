// src/components/AdSlotBanner.tsx
// Renders DB-configured Advertisement / Sponsor Placements on the public website

import React from "react";
import { AdSlotsConfig } from "../types";

interface AdSlotBannerProps {
  adSlots?: AdSlotsConfig | null;
  placement: "leaderboard" | "sidebar" | "inFeed";
  className?: string;
}

export default function AdSlotBanner({ adSlots, placement, className = "" }: AdSlotBannerProps) {
  if (adSlots && adSlots.enabled === false) return null;

  const html =
    placement === "leaderboard"
      ? adSlots?.leaderboardHtml
      : placement === "sidebar"
      ? adSlots?.sidebarHtml
      : adSlots?.inFeedHtml;

  if (!html || !html.trim()) return null;

  return (
    <div className={`notranslate ${className}`}>
      <div className="text-[9px] font-sans uppercase tracking-[0.22em] text-[#888] mb-1 text-center">
        Advertisement
      </div>
      <div
        className="w-full flex justify-center overflow-hidden"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
