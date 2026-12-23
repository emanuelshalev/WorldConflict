import { useSceneUid } from './uid';
import type { SceneArtProps } from './types';
import NationFlag from './Flag';
import './naval-escort.css';

/**
 * naval_escort: warships escorting a tanker through a strait at night.
 * One bold composition for a 200 px thumbnail: the tanker's long low hull against the moon's glint,
 * the escort's raked bow and mast in front of it, headlands closing in on both sides.
 * One gentle loop (the swell, transform only); the still is the resting frame.
 */

export default function NavalEscort({ a, mood }: SceneArtProps) {
  const uid = useSceneUid();
  const id = (n: string) => `ne-${n}-${uid}`;
  const u = (n: string) => `url(#${id(n)})`;
  const good = mood === 'good';
  const bad = mood === 'bad';
  // mood: good is a warm dawn line on the horizon, bad is a burning ship's glow far off, neutral is moonlight
  const glow = good ? '#f2b45a' : bad ? '#ff5a3c' : '#9cc4e8';
  const sky = bad ? ['#070d18', '#1c1c2a', '#4a2424'] : good ? ['#0a1a30', '#2a3e5c', '#8a6a52'] : ['#06111f', '#122a45', '#2a4a6a'];
  return (
    <svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" className="art art-naval_escort" aria-hidden>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="0.7" stopColor={sky[1]} />
          <stop offset="1" stopColor={sky[2]} />
        </linearGradient>
        <radialGradient id={id('moon')} gradientUnits="userSpaceOnUse" cx="250" cy="82" r="120">
          <stop offset="0" stopColor="#dfeaf5" stopOpacity="0.55" />
          <stop offset="0.25" stopColor="#9cc4e8" stopOpacity="0.18" />
          <stop offset="1" stopColor="#9cc4e8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('far')} gradientUnits="userSpaceOnUse" cx={bad ? 560 : 330} cy="192" r={good ? 260 : 200}>
          <stop offset="0" stopColor={glow} stopOpacity={good || bad ? 0.75 : 0} />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('sea')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24405e" />
          <stop offset="0.12" stopColor="#13283f" />
          <stop offset="0.5" stopColor="#081626" />
          <stop offset="1" stopColor="#03080f" />
        </linearGradient>
        <linearGradient id={id('glint')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6f0f8" stopOpacity="0.85" />
          <stop offset="1" stopColor="#9cc4e8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('hull')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1824" />
          <stop offset="1" stopColor="#03070c" />
        </linearGradient>
        <linearGradient id={id('grey')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#62788e" />
          <stop offset="0.55" stopColor="#33465a" />
          <stop offset="1" stopColor="#111b26" />
        </linearGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#cfe2f2" stopOpacity="0.1" />
          <stop offset="0.5" stopColor="#cfe2f2" stopOpacity="0.85" />
          <stop offset="1" stopColor="#cfe2f2" stopOpacity="0.2" />
        </linearGradient>
        <filter id={id('soft')} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>

      {/* sky, moon and the far light of the mood */}
      <rect width="640" height="200" fill={u('sky')} />
      <rect width="640" height="200" fill={u('far')} />
      <rect width="640" height="360" fill={u('moon')} />
      <circle cx="250" cy="82" r="15" fill="#eef4fa" />
      <circle cx="255" cy="78" r="13" fill={sky[1]} opacity="0.18" />
      {bad && (
        <g>
          <ellipse cx="572" cy="150" rx="26" ry="40" fill="#1c1418" opacity="0.6" filter={u('soft')} />
          <ellipse cx="590" cy="112" rx="30" ry="22" fill="#1c1418" opacity="0.35" filter={u('soft')} />
          <ellipse cx="560" cy="188" rx="16" ry="6" fill="#ff7a3c" opacity="0.7" filter={u('soft')} />
          <circle cx="560" cy="190" r="3" fill="#ffd08a" />
        </g>
      )}

      {/* the strait: far ranges, then the two headlands closing in */}
      <path d="M0 150 C60 140 120 150 170 168 C200 178 230 186 262 192 H0 Z" fill="#14283e" />
      <path d="M640 156 C590 150 540 162 500 176 C470 186 440 190 404 192 H640 Z" fill="#14283e" />
      <path d="M0 168 C50 160 110 170 150 182 C175 188 196 191 220 192 H0 Z" fill="#0a1626" />
      <path d="M640 172 C600 168 560 176 520 184 C500 188 480 191 460 192 H640 Z" fill="#0a1626" />

      {/* the sea, its haze band at the horizon and the moon's glint */}
      <rect y="192" width="640" height="168" fill={u('sea')} />
      <rect y="192" width="640" height="2" fill={glow} opacity={good ? 0.6 : 0.25} />
      <g fill={u('glint')}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
          <rect key={i} x={250 - (14 + i * 4) / 2 + (i % 2 ? 5 : -4)} y={196 + i * 9} width={14 + i * 4} height={1.6} rx="0.8" opacity={1 - i * 0.08} />
        ))}
      </g>

      <g className="ne-swell">
        {/* a second tanker trailing far behind */}
        <path d="M520 192 L524 186 H590 V180 H600 V186 H606 L602 192 Z" fill="#07111c" />

        {/* the tanker: a long low hull, deck pipes, the block and funnel at the stern */}
        <g transform="translate(230 228) scale(1.1) translate(-286 -228)">
        <path d="M430 230 C380 236 160 236 120 230" fill="none" stroke="#cfe2f2" strokeOpacity="0.18" strokeWidth="3" filter={u('soft')} />
        <path d="M108 206 L120 228 H444 L452 206 Z" fill={u('hull')} />
        <path d="M108 206 H452" stroke={u('rim')} strokeWidth="1.4" />
        <path d="M120 222 H444" stroke="#5a1e1e" strokeOpacity="0.55" strokeWidth="2" />
        <path d="M150 203 H380 M150 200 H380" stroke="#16222e" strokeWidth="1.4" />
        {[176, 226, 276, 326].map((x) => (
          <path key={x} d={`M${x} 206 V190 M${x - 8} 194 H${x + 8}`} stroke="#0c1620" strokeWidth="2" />
        ))}
        <path d="M398 206 V172 H440 V206 Z" fill="#0b1520" />
        <path d="M392 176 H446 V170 H392 Z" fill="#101c28" />
        <path d="M398 172 H440" stroke={u('rim')} strokeWidth="1.2" />
        <path d="M414 170 V156 H428 V170 Z" fill="#0b1520" />
        <rect x="414" y="158" width="14" height="3" fill={a[0]} opacity="0.55" />
        {[402, 410, 418, 426, 434].map((x, i) => (
          <rect key={x} x={x} y="180" width="4" height="3" fill="#ffd28a" opacity={i % 2 ? 0.75 : 0.35} />
        ))}
        <path d="M126 206 V184" stroke="#0c1620" strokeWidth="2" />
        <circle cx="126" cy="183" r="1.8" fill="#f4f8fc" />
        <circle cx="436" cy="152" r="1.8" fill="#f4f8fc" />
        <path d="M452 226 C490 230 540 228 600 232" fill="none" stroke="#cfe2f2" strokeOpacity="0.25" strokeWidth="1.2" />
        </g>

        {/* the near escort: raked bow, forward gun, angled superstructure, the mast with its ensign and radar */}
        <g transform="translate(440 262) scale(1.22) translate(-440 -262)">
        <path d="M600 262 C520 270 380 270 330 262" fill="none" stroke="#cfe2f2" strokeOpacity="0.2" strokeWidth="4" filter={u('soft')} />
        <path d="M296 236 L334 262 H604 L616 240 Z" fill={u('grey')} />
        <path d="M296 236 L616 240" stroke={u('rim')} strokeWidth="1.6" />
        <path d="M330 259 H606" stroke="#060b11" strokeWidth="3" opacity="0.7" />
        <g fill="#3e5468">
          <path d="M360 238 H384 L388 232 H366 Z" />
          <rect x="336" y="231" width="30" height="3" rx="1.5" />
          <path d="M418 239 V210 L430 198 H484 L496 210 V239 Z" />
          <path d="M430 198 L438 188 H474 L482 198 Z" fill="#4a6278" />
          <path d="M500 239 V222 H528 V239 Z" />
        </g>
        <path d="M430 198 H484 M438 188 H474" stroke={u('rim')} strokeWidth="1.2" />
        {[440, 448, 456, 464].map((x) => (
          <rect key={x} x={x} y="191" width="5" height="3" fill="#7fb8e6" opacity="0.6" />
        ))}
        <path d="M456 188 L452 146 H460 Z" fill="#34485c" />
        <path d="M444 160 H468 M447 152 H465" stroke="#2e4256" strokeWidth="2" />
        <rect x="440" y="140" width="32" height="4" rx="2" fill="#3a4e62" />
        <path d="M512 222 L516 204 H520 L524 222 Z" fill="#1f3042" />
        <path d="M544 239 H612" stroke="#3a4e62" strokeWidth="1.2" />
        <path d="M460 150 H462" stroke="#34485c" strokeWidth="1.4" />
        <NationFlag colors={a} x={462} y={147} w={17} h={11} />
        <circle cx="456" cy="138" r="1.8" fill="#f4f8fc" />
        <circle cx="484" cy="204" r="2" fill="#3ddc84" />
        <path d="M486 204 L610 186 L610 222 Z" fill="#3ddc84" opacity="0.05" />

        {/* the escort's wake and bow wave */}
        <path d="M616 254 C628 256 636 258 640 260" fill="none" stroke="#cfe2f2" strokeOpacity="0.35" strokeWidth="1.6" />
        <path d="M296 237 C290 246 292 254 300 260" fill="none" stroke="#e6f0f8" strokeOpacity="0.35" strokeWidth="1.2" />
        </g>
      </g>

      {/* the near water stays quiet for the caption */}
      <rect y="272" width="640" height="88" fill="#02060b" opacity="0.35" />
      {bad && <rect width="640" height="360" fill="#ff3020" opacity="0.06" />}
    </svg>
  );
}
