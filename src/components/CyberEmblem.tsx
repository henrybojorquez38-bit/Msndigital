import { useEffect, useState } from 'react';

const OFFICIAL_LOGO_SRC = '/assets/aistudio/IMG_20261123_024137_16493e8c.png';

export function CyberEmblem() {
  const [meridianPhase, setMeridianPhase] = useState(0);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (prefersReducedMotion) return;

    let frameId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setMeridianPhase((prev) => (prev + dt * 0.45) % 1);
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  // Compute rotating meridian ellipse radii for 3D wireframe globe spin
  const meridianCount = 5;
  const meridians = Array.from({ length: meridianCount }, (_, i) => {
    const angle = ((i / meridianCount + meridianPhase) % 1) * Math.PI;
    const rx = Math.abs(Math.cos(angle)) * 108;
    return {
      key: i,
      rx: Math.max(4, rx),
      opacity: 0.34 + Math.abs(Math.sin(angle)) * 0.5,
    };
  });

  return (
    <div className="w-full max-w-[540px] mx-auto select-none space-y-2.5">
      {/* Top-left MSNdigital Matrix-teleportation mail envelope mark */}
      <div className="flex items-end gap-3 px-1">
        <svg
          viewBox="0 0 64 56"
          className="h-13 w-15 shrink-0 drop-shadow-[0_0_10px_rgba(0,255,136,0.55)]"
          role="img"
          aria-label="Logo de carta de correo apareciendo por teletransportación desde la lluvia de código Matrix"
        >
          <defs>
            <linearGradient id="matrix-mail-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00FF88" />
              <stop offset="55%" stopColor="#00D9FF" />
              <stop offset="100%" stopColor="#00FF88" />
            </linearGradient>
            <linearGradient id="teleport-beam-green" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#00FF88" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#00FF88" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="teleport-beam-blue" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#00D9FF" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Upper teleportation entry portal / scan horizon */}
          <ellipse
            cx="32"
            cy="5"
            rx="24"
            ry="2.5"
            fill="rgba(0, 255, 136, 0.14)"
            stroke="#00D9FF"
            strokeWidth="0.9"
            strokeOpacity="0.75"
          />

          {/* Vertical teleportation light beams entering top of envelope */}
          <line x1="14" y1="5" x2="14" y2="27" stroke="url(#teleport-beam-green)" strokeWidth="1.2" />
          <line x1="21" y1="4" x2="21" y2="27" stroke="url(#teleport-beam-blue)" strokeWidth="1.2" />
          <line x1="28" y1="3" x2="28" y2="27" stroke="url(#teleport-beam-green)" strokeWidth="1.4" />
          <line x1="36" y1="3" x2="36" y2="27" stroke="url(#teleport-beam-blue)" strokeWidth="1.4" />
          <line x1="43" y1="4" x2="43" y2="27" stroke="url(#teleport-beam-green)" strokeWidth="1.2" />
          <line x1="50" y1="5" x2="50" y2="27" stroke="url(#teleport-beam-blue)" strokeWidth="1.2" />

          {/* Matrix code rain glyphs descending into the envelope */}
          <g
            fontFamily="IBM Plex Mono, monospace"
            fontSize="5.4"
            fontWeight="700"
            textAnchor="middle"
            className="animate-matrix-teleport"
          >
            <text x="14" y="12" fill="#00FF88">1</text>
            <text x="14" y="19" fill="#00FF88" opacity="0.75">0</text>
            <text x="21" y="10" fill="#00D9FF">0</text>
            <text x="21" y="17" fill="#00D9FF">M</text>
            <text x="28" y="11" fill="#00FF88">1</text>
            <text x="28" y="18" fill="#00FF88">@</text>
            <text x="36" y="10" fill="#00D9FF">S</text>
            <text x="36" y="17" fill="#00D9FF">1</text>
            <text x="43" y="12" fill="#00FF88">0</text>
            <text x="43" y="19" fill="#00FF88">N</text>
            <text x="50" y="11" fill="#00D9FF">1</text>
            <text x="50" y="18" fill="#00D9FF" opacity="0.8">0</text>
          </g>

          {/* Teleportation materialization pixels along the top edge of the envelope */}
          <g fill="#00FF88">
            <rect x="12" y="22" width="2.4" height="2.4" opacity="0.85" />
            <rect x="20" y="21" width="2.2" height="2.2" fill="#00D9FF" opacity="0.9" />
            <rect x="27" y="23" width="2.6" height="2" opacity="0.95" />
            <rect x="34" y="21.5" width="2.4" height="2.2" fill="#00D9FF" opacity="0.9" />
            <rect x="42" y="22.5" width="2.2" height="2.2" opacity="0.85" />
            <rect x="48" y="21" width="2.2" height="2" fill="#00D9FF" opacity="0.8" />
          </g>

          {/* Mail Envelope body emerging from teleportation */}
          <rect
            x="8"
            y="26"
            width="48"
            height="26"
            rx="3"
            fill="rgba(3, 7, 18, 0.85)"
            stroke="url(#matrix-mail-stroke)"
            strokeWidth="2.1"
            strokeDasharray="6 1.5 34 1.5 52"
          />

          {/* Subtle Matrix scanlines inside envelope */}
          <line x1="12" y1="33" x2="52" y2="33" stroke="#00FF88" strokeWidth="0.6" strokeOpacity="0.28" />
          <line x1="12" y1="45" x2="52" y2="45" stroke="#00D9FF" strokeWidth="0.6" strokeOpacity="0.28" />

          {/* Envelope flap & fold lines */}
          <path
            d="M9.5 27.5 L32 41 L54.5 27.5"
            fill="none"
            stroke="url(#matrix-mail-stroke)"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 50.5 L24.5 37.5 M54.5 50.5 L39.5 37.5"
            fill="none"
            stroke="#00D9FF"
            strokeWidth="1.35"
            strokeOpacity="0.65"
            strokeLinecap="round"
          />

          {/* Glowing seal dot at flap vertex */}
          <circle cx="32" cy="41" r="2.1" fill="#00FF88" />
        </svg>

        <div className="pb-1">
          <span className="text-sm sm:text-base tracking-tight text-white">
            <span className="font-bold">MSN</span>
            <span className="font-medium text-cyan-300">digital</span>
          </span>
        </div>
      </div>

      {/* Main framed Cyber Emblem */}
      <div className="relative overflow-hidden rounded-lg">
        {/* Official platform logo positioned behind the rotating wireframe globe */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center py-4"
        >
          {!logoError ? (
            <div className="relative h-[82%] max-h-[228px] aspect-[4/5] overflow-hidden rounded-2xl border border-cyan-400/25 shadow-[0_0_32px_rgba(0,217,255,0.18)]">
              <img
                src={OFFICIAL_LOGO_SRC}
                alt="Logo oficial de MSNcorreodigital"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-full w-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(3,7,18,0.08)_42%,rgba(3,7,18,0.82)_100%)]" />
            </div>
          ) : (
            <div className="h-[78%] aspect-[4/5] rounded-2xl border border-slate-700/70 bg-gradient-to-br from-slate-900 via-cyan-950/60 to-emerald-950/50 flex items-center justify-center">
              <span className="font-mono text-xs tracking-widest text-cyan-300/80">
                MSN DIGITAL
              </span>
            </div>
          )}
        </div>

        <svg
          viewBox="0 0 620 310"
          className="relative z-10 w-full h-auto overflow-visible text-[#07ffff]"
          role="img"
          aria-label="Emblema MSNdigital con letras neón M y N flanqueando dos androides de tres ojos en líneas neón azul y verde, estrella mariposa Gemini, globo terráqueo giratorio y logo oficial de MSNcorreodigital"
        >
          <defs>
            <filter id="glow-gray" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-blue" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-green" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="gemini-msn-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00D9FF" />
              <stop offset="50%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#00FF88" />
            </linearGradient>
          </defs>

          {/* Rotating Neon-Gray Wireframe Globe in front of the official logo */}
          <g transform="translate(310, 155)" filter="url(#glow-gray)">
            {/* Outer sphere with translucent fill so the official logo shows behind it */}
            <circle
              cx="0"
              cy="0"
              r="108"
              fill="rgba(2, 6, 23, 0.12)"
              stroke="#CBD5E1"
              strokeWidth="1.75"
              strokeOpacity="0.88"
              className="font-['Times_New_Roman'] font-bold"
            />

            {/* Tilted axis ring */}
            <g transform="rotate(-14)">
              {/* Latitude parallels */}
              <ellipse
                cx="0"
                cy="0"
                rx="108"
                ry="24"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.15"
                strokeOpacity="0.65"
              />
              <ellipse
                cx="0"
                cy="-52"
                rx="94"
                ry="18"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.05"
                strokeOpacity="0.52"
              />
              <ellipse
                cx="0"
                cy="52"
                rx="94"
                ry="18"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.05"
                strokeOpacity="0.52"
              />
              <ellipse
                cx="0"
                cy="-86"
                rx="65"
                ry="11"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="0.95"
                strokeOpacity="0.45"
              />
              <ellipse
                cx="0"
                cy="86"
                rx="65"
                ry="11"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="0.95"
                strokeOpacity="0.45"
              />

              {/* Rotating longitude meridians */}
              {meridians.map((m) => (
                <ellipse
                  key={m.key}
                  cx="0"
                  cy="0"
                  rx={m.rx}
                  ry="108"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.15"
                  strokeOpacity={m.opacity}
                />
              ))}

              {/* Polar axis line */}
              <line
                x1="0"
                y1="-118"
                x2="0"
                y2="118"
                stroke="#94A3B8"
                strokeWidth="1"
                strokeDasharray="4 4"
                strokeOpacity="0.55"
              />
            </g>
          </g>

          {/* Left Neon Blue Android-Alien (Outline Only) */}
          <g
            transform="translate(148, 76)"
            filter="url(#glow-blue)"
            fill="rgba(3, 7, 18, 0.45)"
            stroke="#00D9FF"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {/* Central Toy-Story-alien-style antenna */}
            <line x1="56" y1="22" x2="56" y2="3" />
            <circle cx="56" cy="0" r="5" />

            {/* Pointed Alien Ears on sides of Android head */}
            <path d="M12,56 L-6,44 L10,70" fill="rgba(3, 7, 18, 0.45)" />
            <path d="M100,56 L118,44 L102,70" fill="rgba(3, 7, 18, 0.45)" />

            {/* Android Dome Head */}
            <path d="M12,74 C12,34 32,20 56,20 C80,20 100,34 100,74 Z" />

            {/* Three Alien Eyes */}
            <circle cx="34" cy="48" r="7.5" fill="rgba(3, 7, 18, 0.85)" />
            <circle cx="56" cy="41" r="8" fill="rgba(3, 7, 18, 0.85)" />
            <circle cx="78" cy="48" r="7.5" fill="rgba(3, 7, 18, 0.85)" />
            <circle cx="34" cy="48" r="2.2" fill="#00D9FF" stroke="none" />
            <circle cx="56" cy="41" r="2.4" fill="#00D9FF" stroke="none" />
            <circle cx="78" cy="48" r="2.2" fill="#00D9FF" stroke="none" />

            {/* Friendly Alien Smile */}
            <path d="M41,62 Q56,70 71,62" fill="none" strokeWidth="2.2" />

            {/* Android Body Outline */}
            <path d="M14,82 L98,82 L98,148 Q98,162 84,162 L28,162 Q14,162 14,148 Z" />

            {/* Left & Right Capsule Arms */}
            <rect x="-8" y="84" width="16" height="58" rx="8" />
            <rect x="104" y="84" width="16" height="58" rx="8" />

            {/* Left & Right Capsule Legs */}
            <rect x="29" y="162" width="18" height="36" rx="9" />
            <rect x="65" y="162" width="18" height="36" rx="9" />
          </g>

          {/* Right Neon Green Android-Alien (Outline Only) */}
          <g
            transform="translate(360, 76)"
            filter="url(#glow-green)"
            fill="rgba(3, 7, 18, 0.45)"
            stroke="#00FF88"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {/* Central Alien Antenna */}
            <line x1="56" y1="22" x2="56" y2="3" />
            <circle cx="56" cy="0" r="5" />

            {/* Pointed Alien Ears */}
            <path d="M12,56 L-6,44 L10,70" fill="rgba(3, 7, 18, 0.45)" />
            <path d="M100,56 L118,44 L102,70" fill="rgba(3, 7, 18, 0.45)" />

            {/* Android Dome Head */}
            <path d="M12,74 C12,34 32,20 56,20 C80,20 100,34 100,74 Z" />

            {/* Three Alien Eyes */}
            <circle cx="34" cy="48" r="7.5" fill="rgba(3, 7, 18, 0.85)" />
            <circle cx="56" cy="41" r="8" fill="rgba(3, 7, 18, 0.85)" />
            <circle cx="78" cy="48" r="7.5" fill="rgba(3, 7, 18, 0.85)" />
            <circle cx="34" cy="48" r="2.2" fill="#00FF88" stroke="none" />
            <circle cx="56" cy="41" r="2.4" fill="#00FF88" stroke="none" />
            <circle cx="78" cy="48" r="2.2" fill="#00FF88" stroke="none" />

            {/* Friendly Alien Smile */}
            <path d="M41,62 Q56,70 71,62" fill="none" strokeWidth="2.2" />

            {/* Android Body Outline */}
            <path d="M14,82 L98,82 L98,148 Q98,162 84,162 L28,162 Q14,162 14,148 Z" />

            {/* Left & Right Capsule Arms */}
            <rect x="-8" y="84" width="16" height="58" rx="8" />
            <rect x="104" y="84" width="16" height="58" rx="8" />

            {/* Left & Right Capsule Legs */}
            <rect x="29" y="162" width="18" height="36" rx="9" />
            <rect x="65" y="162" width="18" height="36" rx="9" />
          </g>

          {/* Center Gemini 4-Point Star Styled as the MSN Butterfly */}
          <g transform="translate(310, 149)" className="animate-butterfly-float">
            {/* Upper Left & Lower Left Butterfly-Star Wings (Neon Blue) */}
            <path
              d="M0,-6 C-16,-36 -48,-40 -44,-12 C-42,2 -18,6 0,2 C-16,14 -38,30 -24,42 C-14,50 -2,26 0,8 Z"
              fill="rgba(0, 217, 255, 0.14)"
              stroke="#00D9FF"
              strokeWidth="2.2"
              filter="url(#glow-blue)"
            />
            {/* Upper Right & Lower Right Butterfly-Star Wings (Neon Green) */}
            <path
              d="M0,-6 C16,-36 48,-40 44,-12 C42,2 18,6 0,2 C16,14 38,30 24,42 C14,50 2,26 0,8 Z"
              fill="rgba(0, 255, 136, 0.14)"
              stroke="#00FF88"
              strokeWidth="2.2"
              filter="url(#glow-green)"
            />
            {/* Inner 4-Point Gemini Sparkle Star Core */}
            <path
              d="M0,-28 Q3,-3 28,0 Q3,3 0,28 Q-3,3 -28,0 Q-3,-3 0,-28 Z"
              fill="rgba(3, 7, 18, 0.8)"
              stroke="url(#gemini-msn-grad)"
              strokeWidth="2.4"
              filter="url(#glow-blue)"
            />
            {/* Antenna tips of MSN Butterfly */}
            <path
              d="M-3,-22 Q-11,-34 -16,-33 M3,-22 Q11,-34 16,-33"
              fill="none"
              stroke="url(#gemini-msn-grad)"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>

          {/* Neon Blue Frame Lines (Top & Bottom) + Flanking M & N */}
          <g
            fill="none"
            stroke="#00A6FF"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#glow-blue)"
          >
            {/* Top Horizontal Line */}
            <line x1="16" y1="26" x2="604" y2="26" strokeWidth="2.8" />

            {/* Left Neon M */}
            <path
              d="M28 248 L28 74 L74 166 L120 74 L120 248"
              strokeWidth="3.6"
            />

            {/* Right Neon N */}
            <path
              d="M500 248 L500 74 L592 248 L592 74"
              strokeWidth="3.6"
            />

            {/* Bottom Horizontal Line */}
            <line x1="16" y1="286" x2="604" y2="286" strokeWidth="2.8" />
          </g>
        </svg>
      </div>
    </div>
  );
}
