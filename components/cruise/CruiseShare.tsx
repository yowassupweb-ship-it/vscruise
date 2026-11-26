"use client";

import { openShareModal } from "@/lib/shareModal";

export default function CruiseShare({ title }: { title: string }) {
  return (
    <button type="button" className="cp-summary__share" aria-label="Поделиться круизом" title="Поделиться круизом"
      onClick={() => openShareModal({ url: `${location.origin}${location.pathname}`, title })}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 15V3m-4 4 4-4 4 4M6 11H5a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-2-2h-1" />
      </svg>
    </button>
  );
}
