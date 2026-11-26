import React from 'react';
import { AvatarShape, AvatarColor, AvatarExpression } from '../types';

interface AvatarRendererProps {
  shape: AvatarShape;
  color: AvatarColor;
  expression?: AvatarExpression;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  animate?: boolean;
}

const COLOR_MAP: Record<
  AvatarColor,
  {
    gradStart: string;
    gradEnd: string;
    border: string;
    glow: string;
    isLight: boolean;
  }
> = {
  black: {
    gradStart: '#27272a',
    gradEnd: '#09090b',
    border: 'rgba(255, 255, 255, 0.14)',
    glow: 'rgba(0, 0, 0, 0.5)',
    isLight: false
  },
  brown: {
    gradStart: '#92400e',
    gradEnd: '#451a03',
    border: 'rgba(217, 119, 6, 0.3)',
    glow: 'rgba(146, 64, 14, 0.3)',
    isLight: false
  },
  red: {
    gradStart: '#f87171',
    gradEnd: '#991b1b',
    border: 'rgba(248, 113, 113, 0.4)',
    glow: 'rgba(239, 68, 68, 0.3)',
    isLight: false
  },
  orange: {
    gradStart: '#fb923c',
    gradEnd: '#9a3412',
    border: 'rgba(251, 146, 60, 0.4)',
    glow: 'rgba(249, 115, 22, 0.3)',
    isLight: false
  },
  yellow: {
    gradStart: '#fde047',
    gradEnd: '#a16207',
    border: 'rgba(253, 224, 71, 0.4)',
    glow: 'rgba(234, 179, 8, 0.3)',
    isLight: false
  },
  green: {
    gradStart: '#4ade80',
    gradEnd: '#166534',
    border: 'rgba(74, 222, 128, 0.4)',
    glow: 'rgba(34, 197, 94, 0.3)',
    isLight: false
  },
  mint: {
    gradStart: '#2dd4bf',
    gradEnd: '#115e59',
    border: 'rgba(45, 212, 191, 0.4)',
    glow: 'rgba(20, 184, 166, 0.3)',
    isLight: false
  },
  blue: {
    gradStart: '#60a5fa',
    gradEnd: '#1e40af',
    border: 'rgba(96, 165, 250, 0.4)',
    glow: 'rgba(59, 130, 246, 0.3)',
    isLight: false
  },
  purple: {
    gradStart: '#c084fc',
    gradEnd: '#6b21a8',
    border: 'rgba(192, 132, 252, 0.4)',
    glow: 'rgba(168, 85, 247, 0.3)',
    isLight: false
  },
  pink: {
    gradStart: '#f472b6',
    gradEnd: '#9d174d',
    border: 'rgba(244, 114, 182, 0.4)',
    glow: 'rgba(236, 72, 153, 0.3)',
    isLight: false
  },
  grey: {
    gradStart: '#9ca3af',
    gradEnd: '#4b5563',
    border: 'rgba(156, 163, 175, 0.4)',
    glow: 'rgba(107, 114, 128, 0.3)',
    isLight: false
  },
  white: {
    gradStart: '#ffffff',
    gradEnd: '#e4e4e7',
    border: 'rgba(0, 0, 0, 0.15)',
    glow: 'rgba(255, 255, 255, 0.3)',
    isLight: true
  },
  // Geriye dönük uyumluluk
  silver: {
    gradStart: '#ffffff',
    gradEnd: '#d4d4d8',
    border: 'rgba(0, 0, 0, 0.15)',
    glow: 'rgba(255, 255, 255, 0.3)',
    isLight: true
  },
  teal: {
    gradStart: '#2dd4bf',
    gradEnd: '#115e59',
    border: 'rgba(45, 212, 191, 0.4)',
    glow: 'rgba(20, 184, 166, 0.3)',
    isLight: false
  },
  gold: {
    gradStart: '#fde047',
    gradEnd: '#a16207',
    border: 'rgba(253, 224, 71, 0.4)',
    glow: 'rgba(234, 179, 8, 0.3)',
    isLight: false
  }
};

const SIZE_CLASSES = {
  xs: 'w-5 h-5',
  sm: 'w-7 h-7',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
  xl: 'w-20 h-20',
  '2xl': 'w-32 h-32'
};

export const AvatarRenderer: React.FC<AvatarRendererProps> = ({
  shape = 'circle',
  color = 'blue',
  expression = 'neutral',
  size = 'md',
  className = '',
  animate = true
}) => {
  const currentTheme = COLOR_MAP[color] || COLOR_MAP.blue;
  const eyeFill = currentTheme.isLight ? '#18181b' : '#ffffff';
  const gradId = `mascot-grad-${color}-${shape}`;

  // 16 Farklı İfade (Slanted Capsule ve Duygu Gözleri)
  const renderEyes = (cx: number, cy: number) => {
    switch (expression) {
      case 'attentive': // Dik, uyanık haplar
        return (
          <g className={animate ? 'animate-blink' : ''}>
            <rect x={cx - 10} y={cy - 7} width="6" height="14" rx="3" fill={eyeFill} />
            <rect x={cx + 4} y={cy - 7} width="6" height="14" rx="3" fill={eyeFill} />
          </g>
        );

      case 'surprised': // Şaşkın yuvarlak iri gözler
        return (
          <g className={animate ? 'animate-blink' : ''}>
            <circle cx={cx - 8} cy={cy} r="6" fill={eyeFill} />
            <circle cx={cx + 8} cy={cy} r="6" fill={eyeFill} />
          </g>
        );

      case 'excited': // Heyecanlı büyük bakış
        return (
          <g className={animate ? 'animate-blink' : ''}>
            <rect x={cx - 12} y={cy - 8} width="7" height="16" rx="3.5" transform={`rotate(-15 ${cx - 9} ${cy})`} fill={eyeFill} />
            <rect x={cx + 5} y={cy - 8} width="7" height="16" rx="3.5" transform={`rotate(-15 ${cx + 8} ${cy})`} fill={eyeFill} />
          </g>
        );

      case 'happy': // Mutlu gülümseyen yaylar (^ ^)
        return (
          <g>
            <path d={`M ${cx - 13} ${cy + 2} Q ${cx - 8} ${cy - 8} ${cx - 3} ${cy + 2}`} stroke={eyeFill} strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <path d={`M ${cx + 3} ${cy + 2} Q ${cx + 8} ${cy - 8} ${cx + 13} ${cy + 2}`} stroke={eyeFill} strokeWidth="3.5" strokeLinecap="round" fill="none" />
          </g>
        );

      case 'laughing': // Kahkaha atan kısık gözler (> <)
        return (
          <g>
            <path d={`M ${cx - 13} ${cy - 4} L ${cx - 4} ${cy} L ${cx - 13} ${cy + 4}`} stroke={eyeFill} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d={`M ${cx + 13} ${cy - 4} L ${cx + 4} ${cy} L ${cx + 13} ${cy + 4}`} stroke={eyeFill} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        );

      case 'angry': // Kızgın içe eğik gözler (\ /)
        return (
          <g>
            <rect x={cx - 12} y={cy - 6} width="6" height="14" rx="3" transform={`rotate(25 ${cx - 9} ${cy})`} fill={eyeFill} />
            <rect x={cx + 6} y={cy - 6} width="6" height="14" rx="3" transform={`rotate(-25 ${cx + 9} ${cy})`} fill={eyeFill} />
          </g>
        );

      case 'sad': // Üzgün dışa eğik gözler (/ \)
        return (
          <g>
            <rect x={cx - 12} y={cy - 6} width="6" height="14" rx="3" transform={`rotate(-25 ${cx - 9} ${cy})`} fill={eyeFill} />
            <rect x={cx + 6} y={cy - 6} width="6" height="14" rx="3" transform={`rotate(25 ${cx + 9} ${cy})`} fill={eyeFill} />
          </g>
        );

      case 'scared': // Korkmuş minik noktalar (. .)
        return (
          <g>
            <circle cx={cx - 7} cy={cy} r="3" fill={eyeFill} />
            <circle cx={cx + 7} cy={cy} r="3" fill={eyeFill} />
          </g>
        );

      case 'suspicious': // Şüpheci: biri kısık, biri normal
        return (
          <g>
            <line x1={cx - 13} y1={cy} x2={cx - 3} y2={cy} stroke={eyeFill} strokeWidth="3.5" strokeLinecap="round" />
            <rect x={cx + 3} y={cy - 7} width="6" height="14" rx="3" transform={`rotate(-20 ${cx + 6} ${cy})`} fill={eyeFill} />
          </g>
        );

      case 'confused': // Biri yukarıda biri aşağıda
        return (
          <g>
            <rect x={cx - 11} y={cy - 10} width="6" height="13" rx="3" transform={`rotate(-20 ${cx - 8} ${cy - 4})`} fill={eyeFill} />
            <rect x={cx + 5} y={cy - 2} width="6" height="13" rx="3" transform={`rotate(-20 ${cx + 8} ${cy + 4})`} fill={eyeFill} />
          </g>
        );

      case 'curious': // Meraklı: biri büyük, biri küçük eğik
        return (
          <g>
            <circle cx={cx - 8} cy={cy} r="5.5" fill={eyeFill} />
            <circle cx={cx + 8} cy={cy} r="3.5" fill={eyeFill} />
          </g>
        );

      case 'proud': // Kendinden emin, hafif yukarı bakan
        return (
          <g>
            <rect x={cx - 11} y={cy - 8} width="6" height="13" rx="3" transform={`rotate(-35 ${cx - 8} ${cy})`} fill={eyeFill} />
            <rect x={cx + 5} y={cy - 8} width="6" height="13" rx="3" transform={`rotate(-35 ${cx + 8} ${cy})`} fill={eyeFill} />
          </g>
        );

      case 'shy': // Utangaç, aşağı ve yana bakan
        return (
          <g>
            <circle cx={cx - 9} cy={cy + 4} r="4" fill={eyeFill} />
            <circle cx={cx + 5} cy={cy + 4} r="4" fill={eyeFill} />
          </g>
        );

      case 'unimpressed': // Etkilenmemiş yatay düz çizgiler (- -)
        return (
          <g>
            <line x1={cx - 12} y1={cy} x2={cx - 2} y2={cy} stroke={eyeFill} strokeWidth="3.5" strokeLinecap="round" />
            <line x1={cx + 2} y1={cy} x2={cx + 12} y2={cy} stroke={eyeFill} strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );

      case 'sleepy': // Uykulu kapalı yaylar (_ _)
        return (
          <g>
            <path d={`M ${cx - 12} ${cy - 2} Q ${cx - 7} ${cy + 5} ${cx - 2} ${cy - 2}`} stroke={eyeFill} strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d={`M ${cx + 2} ${cy - 2} Q ${cx + 7} ${cy + 5} ${cx + 12} ${cy - 2}`} stroke={eyeFill} strokeWidth="3" strokeLinecap="round" fill="none" />
          </g>
        );

      case 'neutral': // İmzası olan Grok/Maus stili 2 paralel eğik beyaz kapsül
      default:
        return (
          <g className={animate ? 'animate-blink' : ''}>
            <rect
              x={cx - 11}
              y={cy - 7}
              width="6"
              height="14"
              rx="3"
              transform={`rotate(-22 ${cx - 8} ${cy})`}
              fill={eyeFill}
            />
            <rect
              x={cx + 5}
              y={cy - 7}
              width="6"
              height="14"
              rx="3"
              transform={`rotate(-22 ${cx + 8} ${cy})`}
              fill={eyeFill}
            />
          </g>
        );
    }
  };

  // 8 Geometrik Şekil Gövdesi
  const renderShapeBody = () => {
    switch (shape) {
      case 'pebble':
        return (
          <g>
            <path
              d="M50 16 C76 16 88 30 88 52 C88 74 74 88 50 88 C24 88 12 74 12 52 C12 28 26 16 50 16 Z"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 48)}
          </g>
        );

      case 'squircle':
        return (
          <g>
            <rect
              x="16"
              y="16"
              width="68"
              height="68"
              rx="22"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 50)}
          </g>
        );

      case 'capsule':
        return (
          <g>
            <rect
              x="25"
              y="14"
              width="50"
              height="72"
              rx="25"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 48)}
          </g>
        );

      case 'triangle':
        return (
          <g>
            <path
              d="M50 18 C53 18 56 22 66 40 L82 66 C86 72 82 82 74 82 L26 82 C18 82 14 72 18 66 L34 40 C44 22 47 18 50 18 Z"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 56)}
          </g>
        );

      case 'hexagon':
        return (
          <g>
            <path
              d="M32 20 L68 20 C73 20 78 23 81 28 L93 48 C95 52 95 56 93 60 L81 72 C78 77 73 80 68 80 L32 80 C27 80 22 77 19 72 L7 60 C5 56 5 52 7 48 L19 28 C22 23 27 20 32 20 Z"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 50)}
          </g>
        );

      case 'cloud':
        return (
          <g>
            <path
              d="M32 78 C20 78 12 68 14 56 C14 46 22 38 32 38 C35 24 48 16 62 20 C74 24 80 34 80 44 C88 46 94 54 92 64 C90 74 82 78 72 78 Z"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(52, 52)}
          </g>
        );

      case 'droplet':
        return (
          <g>
            <path
              d="M50 14 C50 14 18 52 18 68 C18 85 32 94 50 94 C68 94 82 85 82 68 C82 52 50 14 50 14 Z"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 68)}
          </g>
        );

      case 'star':
        return (
          <g>
            <path
              d="M50 14 C52 32 68 48 86 50 C68 52 52 68 50 86 C48 68 32 52 14 50 C32 48 48 32 50 14 Z"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 50)}
          </g>
        );

      case 'diamond':
        return (
          <g>
            <path
              d="M50 12 C55 12 88 45 88 50 C88 55 55 88 50 88 C45 88 12 55 12 50 C12 45 45 12 50 12 Z"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 50)}
          </g>
        );

      case 'shield':
        return (
          <g>
            <path
              d="M50 14 C74 14 84 24 84 46 C84 68 64 84 50 88 C36 84 16 68 16 46 C16 24 26 14 50 14 Z"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 48)}
          </g>
        );

      case 'chip':
        return (
          <g>
            <rect
              x="20"
              y="20"
              width="60"
              height="60"
              rx="16"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {/* Yan pinler */}
            <line x1="32" y1="12" x2="32" y2="20" stroke={currentTheme.border} strokeWidth="2" strokeLinecap="round" />
            <line x1="50" y1="12" x2="50" y2="20" stroke={currentTheme.border} strokeWidth="2" strokeLinecap="round" />
            <line x1="68" y1="12" x2="68" y2="20" stroke={currentTheme.border} strokeWidth="2" strokeLinecap="round" />
            <line x1="32" y1="80" x2="32" y2="88" stroke={currentTheme.border} strokeWidth="2" strokeLinecap="round" />
            <line x1="50" y1="80" x2="50" y2="88" stroke={currentTheme.border} strokeWidth="2" strokeLinecap="round" />
            <line x1="68" y1="80" x2="68" y2="88" stroke={currentTheme.border} strokeWidth="2" strokeLinecap="round" />
            {renderEyes(50, 50)}
          </g>
        );

      case 'circle':
      case 'bubble':
      default:
        return (
          <g>
            <circle
              cx="50"
              cy="50"
              r="38"
              fill={`url(#${gradId})`}
              stroke={currentTheme.border}
              strokeWidth="1.5"
            />
            {renderEyes(50, 50)}
          </g>
        );
    }
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]} ${
        animate ? 'animate-float' : ''
      } ${className}`}
    >
      <div
        key={`${shape}-${color}-${expression}`}
        className={`w-full h-full relative flex items-center justify-center ${animate ? 'animate-morph' : ''}`}
      >
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full overflow-visible relative z-10"
          style={{ filter: `drop-shadow(0 2px 10px ${currentTheme.glow})` }}
        >
          <defs>
            <linearGradient id={gradId} x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor={currentTheme.gradStart} />
              <stop offset="100%" stopColor={currentTheme.gradEnd} />
            </linearGradient>
          </defs>

          {renderShapeBody()}
        </svg>
      </div>
    </div>
  );
};
