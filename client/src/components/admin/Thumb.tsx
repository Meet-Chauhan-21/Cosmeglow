import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface ThumbProps {
  src?: string;
  alt?: string;
  /** Size and corners, e.g. "w-10 h-10 rounded-lg" */
  className?: string;
}

/** Small picture; shows a grey icon when the picture is missing or cannot be loaded. */
export const Thumb: React.FC<ThumbProps> = ({ src, alt = '', className = 'w-10 h-10 rounded-lg' }) => {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (!src || failedSrc === src) {
    return (
      <span
        role={alt ? 'img' : undefined}
        aria-label={alt ? `${alt} (picture missing)` : undefined}
        className={`${className} inline-flex items-center justify-center bg-slate-100 text-slate-400 shrink-0`}
      >
        <ImageOff size={16} />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(src)}
      className={`${className} object-cover bg-slate-100 shrink-0`}
    />
  );
};

export default Thumb;
