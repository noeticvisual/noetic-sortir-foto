import React from 'react';
import { WatermarkStyle } from '../types';

interface WatermarkOverlayProps {
  enabled?: boolean;
  text?: string;
  style?: WatermarkStyle;
  opacity?: number;
  variant?: 'card' | 'lightbox';
}

export const WatermarkOverlay: React.FC<WatermarkOverlayProps> = ({
  enabled = false,
  text = 'noetic.visual',
  style = 'diagonal-tiled',
  opacity = 35,
  variant = 'card'
}) => {
  if (!enabled) return null;

  const brandText = (text && text.trim()) ? text.trim() : 'noetic.visual';
  const clampedOpacity = Math.max(10, Math.min(85, opacity)) / 100;
  const isLightbox = variant === 'lightbox';

  // Opacity classes mapped cleanly via SVG fillOpacity / strokeOpacity so no inline style attribute is required
  if (style === 'diagonal-tiled') {
    const tileW = isLightbox ? 260 : 145;
    const tileH = isLightbox ? 150 : 88;
    const fontSize = isLightbox ? 18 : 11;
    const subSize = isLightbox ? 8 : 5.5;
    const patternId = `nv-wm-tile-${variant}-${brandText.replace(/[^a-zA-Z0-9]/g, '')}`;

    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none overflow-hidden z-[6]"
      >
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id={patternId}
              width={tileW}
              height={tileH}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-28)"
            >
              <text
                x={tileW / 2}
                y={tileH / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#FFFFFF"
                fillOpacity={clampedOpacity}
                stroke="#000000"
                strokeOpacity={clampedOpacity * 0.45}
                strokeWidth="0.6"
                paintOrder="stroke fill"
                fontFamily="Georgia, 'Times New Roman', serif"
                fontStyle="italic"
                fontWeight="600"
                fontSize={fontSize}
                letterSpacing="2"
              >
                {brandText}
              </text>
              <text
                x={tileW / 2}
                y={tileH / 2 + (isLightbox ? 16 : 10)}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#C5A059"
                fillOpacity={clampedOpacity * 0.85}
                fontFamily="monospace"
                fontSize={subSize}
                letterSpacing="3"
              >
                PROOF PREVIEW
              </text>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </svg>
      </div>
    );
  }

  if (style === 'editorial-center') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none overflow-hidden z-[6] flex items-center justify-center p-4"
      >
        <svg
          viewBox="0 0 400 120"
          className={isLightbox ? 'w-[72%] max-w-[460px] h-auto' : 'w-[82%] max-w-[230px] h-auto'}
          xmlns="http://www.w3.org/2000/svg"
        >
          <line
            x1="40"
            y1="30"
            x2="360"
            y2="30"
            stroke="#FFFFFF"
            strokeOpacity={clampedOpacity * 0.6}
            strokeWidth="0.8"
          />
          <text
            x="200"
            y="64"
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#FFFFFF"
            fillOpacity={clampedOpacity}
            stroke="#000000"
            strokeOpacity={clampedOpacity * 0.5}
            strokeWidth="1"
            paintOrder="stroke fill"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontStyle="italic"
            fontWeight="600"
            fontSize="32"
            letterSpacing="4"
          >
            {brandText}
          </text>
          <text
            x="200"
            y="90"
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#EDEDED"
            fillOpacity={clampedOpacity * 0.85}
            stroke="#000000"
            strokeOpacity={clampedOpacity * 0.4}
            strokeWidth="0.5"
            paintOrder="stroke fill"
            fontFamily="sans-serif"
            fontSize="9"
            letterSpacing="6"
          >
            CLIENT GALLERY PROOF
          </text>
          <line
            x1="90"
            y1="106"
            x2="310"
            y2="106"
            stroke="#C5A059"
            strokeOpacity={clampedOpacity * 0.75}
            strokeWidth="0.8"
          />
        </svg>
      </div>
    );
  }

  if (style === 'diagonal-single') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none overflow-hidden z-[6] flex items-center justify-center"
      >
        <svg
          viewBox="0 0 500 140"
          className={isLightbox ? 'w-[88%] max-w-[580px] -rotate-[28deg]' : 'w-[95%] -rotate-[28deg]'}
          xmlns="http://www.w3.org/2000/svg"
        >
          <text
            x="250"
            y="72"
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#FFFFFF"
            fillOpacity={clampedOpacity}
            stroke="#000000"
            strokeOpacity={clampedOpacity * 0.5}
            strokeWidth="1.2"
            paintOrder="stroke fill"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontStyle="italic"
            fontWeight="700"
            fontSize="40"
            letterSpacing="5"
          >
            {brandText}
          </text>
          <line
            x1="60"
            y1="102"
            x2="440"
            y2="102"
            stroke="#FFFFFF"
            strokeOpacity={clampedOpacity * 0.55}
            strokeWidth="1"
          />
        </svg>
      </div>
    );
  }

  // 'corner-signature'
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none select-none overflow-hidden z-[6] flex items-end justify-end ${
        isLightbox ? 'p-5 sm:p-7' : 'p-2.5'
      }`}
    >
      <svg
        viewBox="0 0 240 54"
        className={isLightbox ? 'w-44 sm:w-56 h-auto' : 'w-28 sm:w-32 h-auto'}
        xmlns="http://www.w3.org/2000/svg"
      >
        <text
          x="232"
          y="26"
          textAnchor="end"
          dominantBaseline="middle"
          fill="#FFFFFF"
          fillOpacity={clampedOpacity}
          stroke="#000000"
          strokeOpacity={clampedOpacity * 0.55}
          strokeWidth="0.9"
          paintOrder="stroke fill"
          fontFamily="Georgia, 'Times New Roman', serif"
          fontStyle="italic"
          fontWeight="600"
          fontSize="22"
          letterSpacing="2"
        >
          {brandText}
        </text>
        <text
          x="232"
          y="44"
          textAnchor="end"
          dominantBaseline="middle"
          fill="#C5A059"
          fillOpacity={clampedOpacity * 0.9}
          fontFamily="monospace"
          fontSize="8"
          letterSpacing="3"
        >
          STUDIO PROOF
        </text>
      </svg>
    </div>
  );
};
