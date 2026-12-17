import React, { useState } from 'react';
import { DEFAULT_LOGO } from '../../config';

interface StoreLogoProps {
  /** Logo saved in the admin settings */
  src?: string;
  alt?: string;
  className?: string;
}

/** The store logo; shows the official one when none is saved or it cannot be loaded. */
export const StoreLogo: React.FC<StoreLogoProps> = ({ src, alt = 'CosmeGlow Logo', className }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  return (
    <img
      src={src && failedSrc !== src ? src : DEFAULT_LOGO}
      alt={alt}
      className={className}
      onError={() => src && setFailedSrc(src)}
    />
  );
};

export default StoreLogo;
