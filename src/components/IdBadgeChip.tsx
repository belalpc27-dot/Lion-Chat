import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { analyzeSpecialId } from '../utils/specialId.ts';
import { SPECIAL_ID_BADGES_BY_TIER } from '../data/adminCosmeticsCatalog.ts';

interface IdBadgeChipProps {
  id: number | string | null | undefined;
  prefix?: string;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'light' | 'dark' | 'gold' | 'pill';
  copyable?: boolean;
  copied?: boolean;
  onCopy?: () => void;
  className?: string;
}

export const IdBadgeChip: React.FC<IdBadgeChipProps> = ({
  id,
  prefix = 'ID:',
  size = 'sm',
  variant = 'light',
  copyable = false,
  copied = false,
  onCopy,
  className = '',
}) => {
  const [imgErr, setImgErr] = useState(false);
  const analysis = analyzeSpecialId(id);
  const displayId = analysis.idStr || String(id ?? '');

  // Regular (non-special) IDs keep clean plain numeric text with ID:/UID: prefix
  if (!analysis.isSpecial || analysis.tier === 0) {
    const plainTextColor =
      variant === 'dark'
        ? 'text-white/75'
        : variant === 'gold'
        ? 'text-[#FDE68A]/90'
        : variant === 'pill'
        ? 'bg-[#F7F6FB] border border-[#E5E0F3] px-2 py-0.5 rounded-md text-[#7C3AED] font-mono font-black'
        : 'text-[#5B507A]';

    if (copyable && onCopy) {
      return (
        <button
          type="button"
          onClick={onCopy}
          dir="ltr"
          title="نسخ المعرف"
          className={`inline-flex items-center gap-1 tabular-nums cursor-pointer transition-opacity hover:opacity-80 ${plainTextColor} ${className}`}
        >
          <span>{prefix}{displayId}</span>
          {copied ? <Check size={11} className="text-emerald-500 shrink-0" /> : <Copy size={11} className="opacity-70 shrink-0" />}
        </button>
      );
    }

    return (
      <span dir="ltr" className={`inline-flex items-center gap-1 tabular-nums ${plainTextColor} ${className}`}>
        {prefix}{displayId}
      </span>
    );
  }

  // Special IDs replace the "ID:" text with the tiered svgagifts.com/badges ID crest!
  const asset = SPECIAL_ID_BADGES_BY_TIER[analysis.tier];
  const barSizeClass =
    size === 'xs'
      ? 'h-[19px] pl-1 pr-1.5 text-[10px] gap-1'
      : size === 'md'
      ? 'h-[26px] pl-1.5 pr-2.5 text-[12px] gap-1.5'
      : 'h-[22px] pl-1 pr-2 text-[11px] gap-1';

  const crestPx = size === 'xs' ? 19 : size === 'md' ? 27 : 23;
  const badgeTitle = `آيدي مميز (${asset.titleAr} · ${analysis.reasonLabel})`;

  const inner = (
    <>
      {!imgErr ? (
        <img
          src={asset.crestImageUrl}
          alt={asset.codeLabel}
          draggable={false}
          onError={() => setImgErr(true)}
          style={{ width: crestPx, height: crestPx }}
          className="object-contain shrink-0 -my-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
        />
      ) : (
        <span className="text-[9px] font-black px-1 rounded bg-white/15 text-amber-200 leading-none">
          {asset.codeLabel}
        </span>
      )}
      <span
        dir="ltr"
        className={`font-black tracking-wider tabular-nums leading-none whitespace-nowrap ${asset.textClass}`}
      >
        {displayId}
      </span>
      {copyable && (
        copied ? (
          <Check size={size === 'xs' ? 10 : 11} className="text-emerald-300 shrink-0" />
        ) : (
          <Copy size={size === 'xs' ? 9 : 10} className="text-white/80 shrink-0" />
        )
      )}
    </>
  );

  const shellClass = `relative overflow-visible inline-flex items-center rounded-full bg-gradient-to-r ${asset.barGradientClass} border ${asset.borderClass} ${asset.glowShadow} select-none shrink-0 ${barSizeClass} ${className}`;

  if (copyable && onCopy) {
    return (
      <button
        type="button"
        onClick={onCopy}
        dir="ltr"
        title={badgeTitle}
        className={`${shellClass} cursor-pointer active:scale-95 transition-transform`}
      >
        <span className="pointer-events-none absolute inset-x-2 top-0 h-[1px] bg-white/45 rounded-full" />
        {inner}
      </button>
    );
  }

  return (
    <span dir="ltr" title={badgeTitle} className={shellClass}>
      <span className="pointer-events-none absolute inset-x-2 top-0 h-[1px] bg-white/45 rounded-full" />
      {inner}
    </span>
  );
};
