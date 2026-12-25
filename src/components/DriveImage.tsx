import React, { useState, useEffect, useRef, useMemo } from 'react';
import { getOptimizedDriveSources } from '../lib/driveUtils';
import { ImageOff, RefreshCw } from 'lucide-react';

// Global cache of successfully loaded image URLs to prevent re-flashing skeleton
const globalLoadedCache = new Set<string>();

interface DriveImageProps {
  src: string;
  alt: string;
  className?: string;
  originalUrl?: string;
  priority?: boolean;
  onLoaded?: () => void;
  onDimensions?: (width: number, height: number) => void;
  sizes?: string;
  protectImage?: boolean;
  objectFit?: 'cover' | 'contain';
}

export const DriveImage: React.FC<DriveImageProps> = ({
  src,
  alt,
  className = '',
  originalUrl,
  priority = false,
  onLoaded,
  onDimensions,
  sizes,
  protectImage = false,
  objectFit = 'cover'
}) => {
  const sources = useMemo(
    () => getOptimizedDriveSources(src, originalUrl),
    [src, originalUrl]
  );
  const [sourceIndex, setSourceIndex] = useState(0);
  const [retryTick, setRetryTick] = useState(0);

  const currentUrl = sources.allThumbnailSources[sourceIndex] || '';
  const isAlreadyCached = Boolean(
    (currentUrl && globalLoadedCache.has(currentUrl)) ||
    (src && globalLoadedCache.has(src))
  );

  const [isLoaded, setIsLoaded] = useState(isAlreadyCached);
  const [hasError, setHasError] = useState(sources.allThumbnailSources.length === 0);
  const [isInView, setIsInView] = useState(priority || isAlreadyCached);
  const imgRef = useRef<HTMLDivElement>(null);
  const imgElRef = useRef<HTMLImageElement>(null);

  // Reset image state when src/originalUrl changes so fallback & error never leak across photos
  useEffect(() => {
    setSourceIndex(0);
    setRetryTick(0);
    if (sources.allThumbnailSources.length === 0) {
      setHasError(true);
      setIsLoaded(false);
      return;
    }
    setHasError(false);
    const cached = Boolean(
      (src && globalLoadedCache.has(src)) ||
      (originalUrl && globalLoadedCache.has(originalUrl))
    );
    setIsLoaded(cached);
    if (priority || cached) {
      setIsInView(true);
    }
  }, [src, originalUrl, priority, sources.allThumbnailSources.length]);

  // Handle fallback if an image source fails
  const handleError = () => {
    if (sourceIndex < sources.allThumbnailSources.length - 1) {
      setSourceIndex(prev => prev + 1);
    } else {
      setHasError(true);
      setIsLoaded(false);
    }
  };

  // If browser already decoded the image before onLoad attached, reveal it immediately (or advance fallback if broken)
  useEffect(() => {
    if (!currentUrl || hasError) return;
    const el = imgElRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        setIsLoaded(true);
        globalLoadedCache.add(currentUrl);
        if (src) globalLoadedCache.add(src);
        onDimensions?.(el.naturalWidth, el.naturalHeight);
      } else {
        handleError();
      }
    }
  }, [currentUrl, src, isInView, hasError, retryTick]);

  // Lazy loading observer for viewport visibility
  useEffect(() => {
    if (priority || isInView || isAlreadyCached || hasError) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: '500px', // Preload images 500px before entering viewport
        threshold: 0.01
      }
    );

    if (imgRef.current) {
      observer.observe(imgRef.current);
    }

    return () => observer.disconnect();
  }, [priority, isInView, isAlreadyCached, hasError]);

  const handleRetry = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (sources.allThumbnailSources.length === 0) return;
    setHasError(false);
    setIsLoaded(false);
    setSourceIndex(0);
    setIsInView(true);
    setRetryTick(prev => prev + 1);
  };

  const renderImg = (isInView || isAlreadyCached || priority) && !hasError && Boolean(currentUrl);

  return (
    <div ref={imgRef} className="relative w-full h-full overflow-hidden bg-[#0E0E11] flex items-center justify-center">
      {/* Quiet Matte Loading Plate */}
      {!isLoaded && !hasError && (
        <div className="absolute inset-0 bg-[#141418] flex items-center justify-center">
          <span className="text-[10px] font-mono tracking-widest text-neutral-600">MEMUAT</span>
        </div>
      )}

      {/* Actual Image: load eagerly once our IntersectionObserver marks it in view so double-lazy never stalls */}
      {renderImg && (
        <img
          key={`${currentUrl}-${retryTick}`}
          ref={imgElRef}
          src={currentUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={!protectImage}
          onContextMenu={(e) => {
            if (protectImage) e.preventDefault();
          }}
          loading="eager"
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          sizes={sizes || '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'}
          onLoad={(e) => {
            setIsLoaded(true);
            globalLoadedCache.add(currentUrl);
            if (src) globalLoadedCache.add(src);
            const img = e.currentTarget;
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              onDimensions?.(img.naturalWidth, img.naturalHeight);
            }
            onLoaded?.();
          }}
          onError={handleError}
          className={`w-full h-full ${objectFit === 'contain' ? 'object-contain' : 'object-cover'} transition-opacity duration-200 ${
            protectImage ? 'select-none' : ''
          } ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      )}

      {/* Error Fallback with Tap-to-Retry */}
      {hasError && (
        <div className="absolute inset-0 bg-[#111114] flex flex-col items-center justify-center p-3 text-center text-neutral-500 gap-1.5">
          <ImageOff className="w-5 h-5 text-neutral-600" />
          <span className="text-[10px] truncate max-w-full font-mono text-neutral-400">{alt}</span>
          {sources.allThumbnailSources.length > 0 && (
            <button
              type="button"
              onClick={handleRetry}
              className="mt-0.5 px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[10px] text-[#C5A059] inline-flex items-center gap-1 transition-studio"
            >
              <RefreshCw className="w-2.5 h-2.5" />
              <span>Muat ulang</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

