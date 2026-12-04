import React, { useState } from 'react';
import { SchoolCrest } from './SchoolCrest';

interface SafeImageProps {
  src?: string;
  alt: string;
  caption?: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  priority?: boolean;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle = 'Royal International School',
  fallbackSubtitle = 'Official Visual Pending Management Upload',
  priority = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="w-full h-full bg-gradient-to-br from-[#183F35] via-[#192B43] to-[#112D26] text-[#F6F4EC] flex flex-col items-center justify-center p-6 text-center select-none"
        role="img"
        aria-label={alt}
      >
        <SchoolCrest className="w-11 h-11 mb-3 opacity-90" />
        <p className="font-serif text-base font-medium tracking-tight text-[#F6F4EC]">{fallbackTitle}</p>
        <p className="text-xs text-[#D4AD60] mt-1 tracking-wide">{fallbackSubtitle}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
