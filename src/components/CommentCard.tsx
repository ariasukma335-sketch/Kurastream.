import {useState} from 'react';
import {VerifiedBadge} from './VerifiedBadge';
import {formatRelativeTime} from '../lib/api';
import {resolveAvatarFilterClass, resolveAvatarSrc} from '../lib/avatars';
import {
  OBITO_SHARINGAN_BANNER_ID,
  RARITY_META,
  getAvatarItemById,
  getBannerItemById,
  isValidRarity,
} from '../lib/gacha';
import type {CommentItem, RarityTier} from '../types/anime';
import {SharinganObitoArt} from './SharinganObitoArt';

interface CommentCardProps {
  comment: CommentItem;
  isCurrentUserPremium?: boolean;
  localAvatarDataUrl?: string;
}

export function CommentCard({
  comment,
  isCurrentUserPremium = false,
  localAvatarDataUrl,
}: CommentCardProps) {
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [bannerBroken, setBannerBroken] = useState(false);

  const isVerified = Boolean(comment.isVerified || (comment.isOwner && isCurrentUserPremium));
  const bannerItem = comment.bannerId
    ? getBannerItemById(comment.bannerId)
    : isVerified
      ? getBannerItemById('legend-galaxy')
      : undefined;

  const bannerRarity: RarityTier = isValidRarity(comment.bannerRarity)
    ? comment.bannerRarity
    : comment.bannerPoster
      ? 'Legend'
      : bannerItem?.rarity || 'Normal';
  const bannerMeta = RARITY_META[bannerRarity];

  const avatarItem = getAvatarItemById(comment.avatarId);
  const avatarRarity: RarityTier = isValidRarity(comment.avatarRarity)
    ? comment.avatarRarity
    : avatarItem?.rarity || (isVerified ? 'Legend' : 'Normal');
  const avatarMeta = RARITY_META[avatarRarity];

  const bannerImageSrc = !bannerBroken
    ? comment.bannerPoster || bannerItem?.imageSrc
    : undefined;

  const avatarSrc = !avatarBroken
    ? resolveAvatarSrc({
        avatarId: comment.avatarId,
        avatarUrl: comment.avatarUrl,
        localAvatarDataUrl: comment.isOwner ? localAvatarDataUrl : undefined,
      })
    : undefined;

  const avatarFilterClass =
    !comment.avatarUrl && !(comment.isOwner && localAvatarDataUrl)
      ? resolveAvatarFilterClass(comment.avatarId)
      : '';

  const initial = comment.author.trim().charAt(0).toUpperCase() || 'A';

  const isSharinganBanner = !comment.bannerPoster && bannerItem?.id === OBITO_SHARINGAN_BANNER_ID;
  const hasBannerVisual = Boolean(bannerImageSrc || isSharinganBanner);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-3.5 ${
        hasBannerVisual ? bannerMeta.cardBorderClass : 'border-white/15'
      } bg-[#0c0d18]`}
    >
      {/* Commenter's Profile Banner Background */}
      {isSharinganBanner ? (
        <>
          <div className="pointer-events-none absolute inset-0">
            <SharinganObitoArt mode="comment" />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07070B]/92 via-[#07070B]/74 to-[#07070B]/35" />
        </>
      ) : bannerImageSrc ? (
        <>
          <img
            src={bannerImageSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBannerBroken(true)}
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 ${
              comment.bannerPoster ? '' : bannerItem?.filterClass || ''
            }`}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07070B]/92 via-[#07070B]/78 to-[#07070B]/58" />
        </>
      ) : null}

      {/* Subtle Legend sheen sweep on non-Sharingan comment banners */}
      {bannerRarity === 'Legend' && hasBannerVisual && !isSharinganBanner && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="legend-mini-sheen absolute inset-y-0 left-0 w-1/2" />
        </div>
      )}

      {/* Subtle rarity pill on top-right when Rare/Epic/Legend */}
      {bannerRarity !== 'Normal' && hasBannerVisual && (
        <span
          className={`pointer-events-none absolute right-2.5 top-2 z-10 rounded-full border px-2 py-0.5 text-[9px] font-bold ${bannerMeta.badgeClass}`}
        >
          {bannerMeta.label}
        </span>
      )}

      <div className="relative z-10 flex items-start gap-3">
        {/* Commenter Avatar with Rarity Frame Ring */}
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-extrabold text-white ${avatarMeta.avatarRingClass} ${
            isVerified
              ? 'bg-gradient-to-br from-sky-400 via-purple-500 to-pink-500'
              : 'bg-gradient-to-br from-orange-400 to-orange-600'
          }`}
        >
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={comment.author}
              referrerPolicy="no-referrer"
              onError={() => setAvatarBroken(true)}
              className={`h-full w-full object-cover ${avatarFilterClass} ${
                avatarRarity === 'Legend' ? 'legend-char-idle' : ''
              }`}
            />
          ) : (
            initial
          )}
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1 pr-14">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span
              className={`font-bold ${isVerified ? 'galaxy-name-text' : 'text-white'}`}
            >
              {comment.author}
            </span>
            {isVerified && <VerifiedBadge size="sm" />}
            <span className="font-mono text-orange-300">
              Lv.{comment.level}
              {comment.rank ? ` · ${comment.rank}` : ''}
            </span>
            <span className="font-mono text-zinc-400">#{comment.memberId}</span>
            <span className="text-[11px] text-zinc-300/80">
              · {formatRelativeTime(comment.createdAt)}
            </span>
          </div>

          <p className="mt-1.5 text-sm leading-relaxed text-zinc-100 break-words">
            {comment.text}
          </p>

          {comment.bannerEpisodeTitle && (
            <p className="mt-1.5 text-[10px] font-medium text-sky-200/80 truncate">
              Banner: {comment.bannerEpisodeTitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
