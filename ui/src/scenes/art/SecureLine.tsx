import { useSceneUid } from './uid';
import type { SceneArtProps } from './types';
import NationFlag from './Flag';
import './secure-line.css';

/**
 * secure_line: a quiet diplomatic call. A secure desk phone under a lamp, and on the wall the closed line
 * running from home, through a third country, to the other side. Readable at 200 px: the handset and the arc.
 * One gentle loop (the relay pulse along the line, transform and opacity only); the still is the resting frame.
 */

const HOME: [number, number] = [168, 128];
const RELAY: [number, number] = [320, 84];
const OTHER: [number, number] = [472, 126];

export default function SecureLine({ a, b, mood }: SceneArtProps) {
  const uid = useSceneUid();
  const id = (n: string) => `sl-${n}-${uid}`;
  const u = (n: string) => `url(#${id(n)})`;
  const good = mood === 'good';
  const bad = mood === 'bad';
  // mood: good is a warm gold lamp and a steady green light, bad a cold room and a red light, neutral amber
  const line = good ? '#ffcf70' : bad ? '#7aa8ff' : '#5fd0e8';
  const led = good ? '#5dffa0' : bad ? '#ff4040' : '#ffc04d';
  const lamp = good ? '#ffc870' : bad ? '#9db8e0' : '#f0c27a';
  const arc = `M${HOME[0]} ${HOME[1]} Q236 66 ${RELAY[0]} ${RELAY[1]} Q404 66 ${OTHER[0]} ${OTHER[1]}`;
  return (
    <svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" className="art art-secure_line" aria-hidden>
      <defs>
        <linearGradient id={id('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={bad ? '#060b12' : '#0c1016'} />
          <stop offset="1" stopColor={bad ? '#0a1220' : '#151515'} />
        </linearGradient>
        <radialGradient id={id('spill')} gradientUnits="userSpaceOnUse" cx="320" cy="100" r="300">
          <stop offset="0" stopColor={line} stopOpacity="0.16" />
          <stop offset="1" stopColor={line} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('screen')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1d28" />
          <stop offset="1" stopColor="#050e15" />
        </linearGradient>
        <linearGradient id={id('desk')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2414" />
          <stop offset="0.4" stopColor="#24160c" />
          <stop offset="1" stopColor="#0e0805" />
        </linearGradient>
        <radialGradient id={id('pool')} gradientUnits="userSpaceOnUse" cx="300" cy="262" r="210">
          <stop offset="0" stopColor={lamp} stopOpacity="0.42" />
          <stop offset="0.6" stopColor={lamp} stopOpacity="0.08" />
          <stop offset="1" stopColor={lamp} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('body')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3f46" />
          <stop offset="0.5" stopColor="#1c2026" />
          <stop offset="1" stopColor="#0b0d10" />
        </linearGradient>
        <linearGradient id={id('hand')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a5058" />
          <stop offset="1" stopColor="#14171b" />
        </linearGradient>
        <filter id={id('blur')} x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <clipPath id={id('panel')}>
          <rect x="110" y="36" width="420" height="140" rx="4" />
        </clipPath>
      </defs>

      <rect width="640" height="360" fill={u('wall')} />
      <rect width="640" height="360" fill={u('spill')} />

      {/* the wall panel: a dark map with the closed line from home, through a third country, to the other side */}
      <rect x="104" y="30" width="432" height="152" rx="6" fill="#05080b" />
      <rect x="110" y="36" width="420" height="140" rx="4" fill={u('screen')} />
      <g clipPath={u('panel')}>
        <g fill="#12303e" opacity="0.9">
          <path d="M118 92 C134 78 160 76 178 86 C198 82 214 94 210 112 C220 128 204 146 186 150 C176 166 152 168 140 154 C124 150 112 132 120 116 C110 108 110 98 118 92 Z" />
          <path d="M262 74 C276 62 300 60 316 68 C334 60 362 64 374 76 C384 90 372 104 352 106 C340 114 318 114 306 106 C284 108 262 98 262 74 Z" />
          <path d="M424 98 C438 84 466 82 486 92 C506 88 528 98 530 110 V160 C514 170 488 172 470 162 C452 164 430 150 432 132 C420 122 418 108 424 98 Z" />
        </g>
        <path d="M110 76 H530 M110 116 H530 M110 156 H530 M180 36 V176 M320 36 V176 M460 36 V176" stroke={line} strokeOpacity="0.07" />
      </g>
      <path d={arc} fill="none" stroke={line} strokeWidth="6" strokeOpacity="0.35" filter={u('blur')} />
      <path d={arc} fill="none" stroke={line} strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
      <circle cx={HOME[0]} cy={HOME[1]} r="5" fill={line} />
      <circle cx={OTHER[0]} cy={OTHER[1]} r="5" fill={line} />
      <circle cx={RELAY[0]} cy={RELAY[1]} r="7" fill="#05080b" stroke="#e8eef2" strokeWidth="2" />
      <path d={`M${RELAY[0]} ${RELAY[1] - 3.5} l3.5 3.5 l-3.5 3.5 l-3.5 -3.5 Z`} fill="#e8eef2" />
      {[HOME, RELAY, OTHER].map(([x, y], i) => (
        <circle key={x} className="sl-relay" cx={x} cy={y} r="9" fill="none" stroke={line} strokeWidth="2" style={{ animationDelay: `${i}s` }} />
      ))}
      <NationFlag colors={a} x={HOME[0] - 12} y={HOME[1] + 10} w={24} h={15} />
      <NationFlag colors={b} x={OTHER[0] - 12} y={OTHER[1] + 10} w={24} h={15} />

      {/* the desk and the lamp's pool */}
      <rect y="232" width="640" height="128" fill={u('desk')} />
      <path d="M0 232 H640" stroke="#6a4a30" strokeOpacity="0.6" />
      <rect y="232" width="640" height="128" fill={u('pool')} />

      {/* a closed pouch on the left */}
      <g transform="translate(70 262) rotate(4)">
        <rect x="3" y="5" width="104" height="38" rx="3" fill="#000" opacity="0.45" filter={u('blur')} />
        <rect width="104" height="36" rx="3" fill="#2a2f36" />
        <rect y="13" width="104" height="8" fill="#7a1f24" />
        <rect x="46" y="10" width="12" height="14" rx="2" fill="#a89060" />
      </g>

      {/* the secure phone: base, keypad, the light, the handset in its cradle, the coiled cord */}
      <g transform="translate(288 264) scale(1.18) translate(-288 -264)">
      <ellipse cx="288" cy="266" rx="96" ry="9" fill="#000" opacity="0.5" filter={u('blur')} />
      <path d="M204 264 L218 224 H356 L372 264 Z" fill={u('body')} />
      <path d="M218 224 H356" stroke={lamp} strokeOpacity="0.5" strokeWidth="1.2" />
      <path d="M226 226 H348 L352 234 H222 Z" fill="#262b31" />
      {[0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((c) => (
        <rect key={`${r}${c}`} x={310 + c * 13 + r * 1.2} y={238 + r * 6.5} width="10" height="4.2" rx="1" fill="#3d434b" />
      )))}
      <rect x="236" y="240" width="44" height="12" rx="2" fill="#0a0c0f" />
      <rect x="240" y="243" width="9" height="6" rx="1.5" fill={led} />
      <rect x="240" y="243" width="9" height="6" rx="1.5" fill={led} opacity="0.5" filter={u('blur')} />
      <rect x="254" y="244" width="22" height="4" rx="1" fill="#2a3038" />
      <path d="M234 222 V214 H250 V222 Z M326 222 V214 H342 V222 Z" fill="#14171b" />
      <path d="M224 214 C224 200 236 196 250 200 L326 200 C340 196 352 200 352 214 C352 220 344 222 336 220 L326 212 H250 L240 220 C232 222 224 220 224 214 Z" fill={u('hand')} />
      <path d="M250 200 L326 200" stroke={lamp} strokeOpacity="0.55" strokeWidth="1.4" />
      <path d="M224 214 C214 222 206 214 198 224 C190 234 202 238 194 248 C186 258 198 262 204 264" fill="none" stroke="#1a1d22" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* a notepad and a pen on the right */}
      <g transform="translate(410 250) rotate(-6)">
        <rect x="3" y="5" width="106" height="64" rx="2" fill="#000" opacity="0.4" filter={u('blur')} />
        <rect width="106" height="64" rx="2" fill="#d9d2c2" />
        <path d="M10 14 H92 M10 24 H86 M10 34 H94 M10 44 H70" stroke="#8a8272" strokeWidth="1.2" />
        <path d="M68 52 L116 20" stroke="#1b1e24" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* the near desk stays quiet for the caption */}
      <rect y="280" width="640" height="80" fill="#000" opacity="0.3" />
    </svg>
  );
}
