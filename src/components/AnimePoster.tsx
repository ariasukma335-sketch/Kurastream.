import {useState} from 'react';
import {Film} from 'lucide-react';
import {apiUrl} from '../lib/apiBase';

interface AnimePosterProps {
  src?: string;
  alt: string;
  className?: string;
}

export function AnimePoster({src, alt, className = ''}: AnimePosterProps) {
  const [stage, setStage] = useState<'direct' | 'proxy' | 'fallback'>(src ? 'direct' : 'fallback');

  const resolvedSrc =
    stage === 'direct'
      ? src
      : stage === 'proxy' && src
        ? apiUrl(`/api/img?url=${encodeURIComponent(src)}`)
        : undefined;

  if (!resolvedSrc || stage === 'fallback') {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-zinc-800 via-zinc-900 to-[#111116] p-3 text-center ${className}`}
      >
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400 border border-orange-500/25">
          <Film className="h-5 w-5" />
        </div>
        <span className="line-clamp-2 text-[11px] font-medium text-zinc-300 leading-snug">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => {
        if (stage === 'direct') {
          setStage('proxy');
        } else {
          setStage('fallback');
        }
      }}
      className={`object-cover ${className}`}
    />
  );
}
