export function RiverArtwork({
  variant = "banner",
  className = "",
}: {
  variant?: "banner" | "panel" | "login";
  className?: string;
}) {
  if (variant === "login") {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl border border-emerald-900/10 bg-[#0b4f4a] text-white ${className}`}
      >
        <svg
          viewBox="0 0 600 680"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
          role="img"
          aria-label="Ilustração hidrográfica da Bacia do Rio Ceará-Mirim"
        >
          <defs>
            <linearGradient id="skyWash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00796b" />
              <stop offset="55%" stopColor="#004d40" />
              <stop offset="100%" stopColor="#064e3b" />
            </linearGradient>
            <linearGradient id="riverFlow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#14b8a6" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.88" />
            </linearGradient>
          </defs>
          <rect width="600" height="680" fill="url(#skyWash)" />

          {/* Curvas topográficas suaves da bacia */}
          <path
            d="M0 170 C140 130, 260 220, 420 175 C500 152, 560 165, 600 148 L600 680 L0 680 Z"
            fill="#00695c"
            opacity="0.48"
          />
          <path
            d="M0 280 C160 230, 310 340, 480 280 C540 258, 575 268, 600 260 L600 680 L0 680 Z"
            fill="#004d40"
            opacity="0.65"
          />
          <path
            d="M0 410 C180 370, 330 470, 600 390 L600 680 L0 680 Z"
            fill="#022c22"
            opacity="0.4"
          />

          {/* Curso meandrante do Rio Ceará-Mirim */}
          <path
            d="M365 -20 C320 90, 435 160, 340 255 C235 360, 125 405, 225 520 C295 600, 210 645, 165 700"
            fill="none"
            stroke="url(#riverFlow)"
            strokeWidth="62"
            strokeLinecap="round"
          />
          <path
            d="M365 -20 C320 90, 435 160, 340 255 C235 360, 125 405, 225 520 C295 600, 210 645, 165 700"
            fill="none"
            stroke="#ccfbf1"
            strokeOpacity="0.35"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray="18 22"
          />

          {/* Pontos de monitoramento ao longo da bacia */}
          <g>
            <circle cx="352" cy="148" r="14" fill="#ecfdf5" fillOpacity="0.22" />
            <circle cx="352" cy="148" r="6" fill="#ecfdf5" />
            <circle cx="295" cy="296" r="16" fill="#ecfdf5" fillOpacity="0.22" />
            <circle cx="295" cy="296" r="6" fill="#ecfdf5" />
            <circle cx="206" cy="492" r="15" fill="#fef3c7" fillOpacity="0.28" />
            <circle cx="206" cy="492" r="6" fill="#fcd34d" />
          </g>
        </svg>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent p-7">
          <p className="text-xs font-medium text-emerald-200">
            Comitê da Bacia Hidrográfica do Rio Ceará-Mirim
          </p>
          <h2 className="mt-1.5 text-xl font-semibold leading-snug text-white">
            Monitoramento contínuo da água, da nascente à foz.
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-emerald-50/85">
            16 municípios da bacia no RN · Referência técnica CONAMA 357/2005 e transparência
            pública das análises laboratoriais.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-brand-darker ${
        variant === "panel" ? "h-28" : "h-full"
      } ${className}`}
    >
      <svg
        viewBox="0 0 960 220"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bannerBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#064e3b" />
            <stop offset="55%" stopColor="#00695c" />
            <stop offset="100%" stopColor="#00796b" />
          </linearGradient>
        </defs>
        <rect width="960" height="220" fill="url(#bannerBg)" />
        <path
          d="M0 155 C210 95, 360 195, 590 132 C730 92, 855 118, 960 94 L960 220 L0 220 Z"
          fill="#004d40"
          opacity="0.7"
        />
        <path
          d="M-20 180 C180 128, 390 212, 620 148 C775 104, 880 140, 980 120"
          fill="none"
          stroke="#5eead4"
          strokeOpacity="0.45"
          strokeWidth="24"
          strokeLinecap="round"
        />
        <path
          d="M-20 180 C180 128, 390 212, 620 148 C775 104, 880 140, 980 120"
          fill="none"
          stroke="#ccfbf1"
          strokeOpacity="0.35"
          strokeWidth="4"
          strokeDasharray="10 14"
        />
      </svg>
    </div>
  );
}
