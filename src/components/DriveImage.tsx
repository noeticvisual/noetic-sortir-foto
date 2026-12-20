import React, { useState, useEffect, useRef } from 'react';
import { getOptimizedDriveSources } from '../lib/driveUtils';
import { ImageOff } from 'lucide-react';

// Global cache of successfully loaded image URLs to prevent re-flashing skeleton
const globalLoadedCache = new Set<string>();

interface DriveImageProps {
  src: string;
  alt: string;
  className?: string;
  originalUrl?: string;
  priority?: boolean;
  onLoaded?: () => void;
  sizes?: string;
  protectImage?: boolean;
}

export const DriveImage: React.FC<DriveImageProps> = ({
  src,
  alt,
  className = '',
  originalUrl,
  priority = false,
  onLoaded,
  sizes,
  protectImage = false
}) => {
  const sources = getOptimizedDriveSources(src, originalUrl);
  const [sourceIndex, setSourceIndex] = useState(0);

  const currentUrl = sources.allThumbnailSources[sourceIndex] || src;
  const isAlreadyCached = globalLoadedCache.has(currentUrl) || globalLoadedCache.has(src);

  const [isLoaded, setIsLoaded] = useState(isAlreadyCached);
  const [hasError, setHasError] = useState(false);
  const [isInView, setIsInView] = useState(priority || isAlreadyCached);
  const imgRef = useRef<HTMLDivElement>(null);
  const imgElRef = useRef<HTMLImageElement>(null);

  // Reset image state when src/originalUrl changes so fallback & error never leak across photos
  useEffect(() => {
    setSourceIndex(0);
    setHasError(false);
    const cached = globalLoadedCache.has(src) || (originalUrl ? globalLoadedCache.has(originalUrl) : false);
    setIsLoaded(cached);
    if (priority || cached) {
      setIsInView(true);
    }
  }, [src, originalUrl, priority]);

  // If browser already decoded the image before onLoad attached, reveal it immediately
  useEffect(() => {
    const el = imgElRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setIsLoaded(true);
      globalLoadedCache.add(currentUrl);
      globalLoadedCache.add(src);
    }
  }, [currentUrl, src, isInView]);

  // Lazy loading observer for viewport visibility
  useEffect(() => {
    if (priority || isInView || isAlreadyCached) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: '400px', // Preload images 400px before entering viewport
        threshold: 0.01
      }
    );

    if (imgRef.current) {
      observer.observe(imgRef.current);
    }

    return () => observer.disconnect();
  }, [priority, isInView, isAlreadyCached]);

  // Handle fallback if an image source fails
  const handleError = () => {
    if (sourceIndex < sources.allThumbnailSources.length - 1) {
      setSourceIndex(prev => prev + 1);
    } else {
      setHasError(true);
    }
  };

  return (
    <div ref={imgRef} className="relative w-full h-full overflow-hidden bg-[#0E0E11] flex items-center justify-center">
      {/* Quiet Matte Loading Plate */}
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 bg-[#141418] flex items-center justify-center">
          <span className="text-[10px] font-mono tracking-widest text-neutral-600">MEMUAT</span>
        </div>
      )}

      {/* Actual Image */}
      {(isInView || isAlreadyCached || priority) && !hasError && (
        <img
          ref={imgElRef}
          src={currentUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={!protectImage}
          onContextMenu={(e) => {
            if (protectImage) e.preventDefault();
          }}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'low'}
          sizes={sizes || '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'}
          onLoad={() => {
            setIsLoaded(true);
            globalLoadedCache.add(currentUrl);
            globalLoadedCache.add(src);
            onLoaded?.();
          }}
          onError={handleError}
          className={`w-full h-full object-cover transition-opacity duration-200 ${
            protectImage ? 'select-none' : ''
          } ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      )}

      {/* Error Fallback */}
      {hasError && (
        <div className="absolute inset-0 bg-[#111114] flex flex-col items-center justify-center p-3 text-center text-neutral-500">
          <ImageOff className="w-5 h-5 mb-1.5 text-neutral-600" />
          <span className="text-[10px] truncate max-w-full font-mono text-neutral-400">{alt}</span>
        </div>
      )}
    </div>
  );
};

