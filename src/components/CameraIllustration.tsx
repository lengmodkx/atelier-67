/** Stylised line-art illustration of a compact α6700-style mirrorless body. */
export function CameraIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 260 170"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Sony α6700 相机示意图"
    >
      <defs>
        <linearGradient id="a67-body" x1="40" y1="44" x2="210" y2="154" gradientUnits="userSpaceOnUse">
          <stop stopColor="#302C26" />
          <stop offset="0.52" stopColor="#1C1A17" />
          <stop offset="1" stopColor="#11100E" />
        </linearGradient>
        <linearGradient id="a67-grip" x1="198" y1="66" x2="232" y2="148" gradientUnits="userSpaceOnUse">
          <stop stopColor="#36312A" />
          <stop offset="1" stopColor="#14120F" />
        </linearGradient>
        <linearGradient id="a67-barrel" x1="74" y1="68" x2="146" y2="144" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3A352E" />
          <stop offset="0.45" stopColor="#1B1916" />
          <stop offset="1" stopColor="#0B0A09" />
        </linearGradient>
        <radialGradient id="a67-glass" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(100 93) rotate(52) scale(30 24)">
          <stop stopColor="#7FB0B8" stopOpacity="0.92" />
          <stop offset="0.38" stopColor="#3A6370" />
          <stop offset="0.68" stopColor="#1A2A33" />
          <stop offset="1" stopColor="#090D10" />
        </radialGradient>
        <radialGradient id="a67-glass-warm" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(118 114) rotate(-40) scale(21 16)">
          <stop stopColor="#E7A05E" stopOpacity="0.66" />
          <stop offset="1" stopColor="#E7A05E" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="a67-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(130 96) rotate(90) scale(112 80)">
          <stop stopColor="#E24A2A" stopOpacity="0.16" />
          <stop offset="1" stopColor="#E24A2A" stopOpacity="0" />
        </radialGradient>
        <filter id="a67-blur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>

      <ellipse cx="132" cy="150" rx="94" ry="11" fill="#000" fillOpacity="0.55" filter="url(#a67-blur)" />
      <circle cx="130" cy="96" r="96" fill="url(#a67-glow)" />

      {/* body */}
      <g>
        <rect x="26" y="59" width="204" height="89" rx="17" fill="url(#a67-body)" stroke="#F7F2E8" strokeOpacity="0.28" strokeWidth="1.1" />
        {/* EVF hump */}
        <path
          d="M82 61 L91 36 C93.5 31.5 97 29.5 102 29.5 L152 29.5 C157 29.5 160.5 31.5 163 36 L172 61 Z"
          fill="url(#a67-body)"
          stroke="#F7F2E8"
          strokeOpacity="0.28"
          strokeWidth="1.1"
        />
        {/* hot shoe */}
        <rect x="103" y="23.5" width="50" height="7" rx="2.4" fill="#26231F" stroke="#F7F2E8" strokeOpacity="0.26" strokeWidth="0.9" />
        <rect x="114" y="25.5" width="28" height="3" rx="1.5" fill="#0C0B0A" />
        {/* left dial */}
        <rect x="36" y="48" width="25" height="11" rx="3.2" fill="#2B2722" stroke="#F7F2E8" strokeOpacity="0.3" strokeWidth="0.9" />
        <path d="M42 48v-2.2M46 48v-2.2M50 48v-2.2M54 48v-2.2" stroke="#F7F2E8" strokeOpacity="0.4" strokeWidth="0.9" strokeLinecap="round" />
        {/* right mode dial + shutter */}
        <rect x="176" y="42" width="29" height="11" rx="3.2" fill="#2B2722" stroke="#F7F2E8" strokeOpacity="0.3" strokeWidth="0.9" />
        <path d="M182 42v-2.4M186.5 42v-2.4M191 42v-2.4M195.5 42v-2.4M200 42v-2.4" stroke="#F7F2E8" strokeOpacity="0.4" strokeWidth="0.9" strokeLinecap="round" />
        <rect x="156" y="49" width="17" height="8.5" rx="4.2" fill="#35302A" stroke="#F7F2E8" strokeOpacity="0.34" strokeWidth="0.9" />
        {/* grip */}
        <path
          d="M206 62 C220 65 230 77 230 94 L230 128 C230 139 222 148 210 148 L198 148 L198 62 Z"
          fill="url(#a67-grip)"
          stroke="#F7F2E8"
          strokeOpacity="0.26"
          strokeWidth="1.1"
        />
        <path d="M210 84c4 12 4 34 0 50M216 82c4 12 4 38 0 54M222 86c3 11 3 32 0 46" stroke="#F7F2E8" strokeOpacity="0.14" strokeWidth="1.2" strokeLinecap="round" />
        {/* brand text */}
        <text x="39" y="82" fontFamily="'DM Mono', monospace" fontSize="8" letterSpacing="1.3" fill="#F7F2E8" fillOpacity="0.76">
          α6700
        </text>
        <circle cx="41" cy="93" r="2.6" fill="#E24A2A" />
        <text x="47" y="96" fontFamily="'DM Mono', monospace" fontSize="5.6" letterSpacing="1.1" fill="#F7F2E8" fillOpacity="0.36">
          ATELIER 67
        </text>
        {/* lens */}
        <circle cx="108" cy="104" r="43" fill="#14120F" stroke="#F7F2E8" strokeOpacity="0.3" strokeWidth="1.1" />
        <circle cx="108" cy="104" r="38" fill="url(#a67-barrel)" stroke="#F7F2E8" strokeOpacity="0.2" strokeWidth="0.9" />
        <circle cx="108" cy="104" r="31" fill="#0C0B0A" stroke="#F7F2E8" strokeOpacity="0.22" strokeWidth="0.9" />
        <circle cx="108" cy="104" r="25" fill="url(#a67-glass)" />
        <circle cx="108" cy="104" r="25" fill="url(#a67-glass-warm)" />
        {/* aperture blades */}
        <g stroke="#F7F2E8" strokeOpacity="0.17" strokeWidth="0.8" fill="none">
          <path d="M95 93 L114 88 L126 101 L119 118 L100 121 L91 108 Z" />
          <path d="M100 100 L110 98 L116 106 L111 114 L101 114 L97 107 Z" />
        </g>
        {/* lens coating reflections */}
        <path d="M91 96 C95 86 105 80 116 80" stroke="#F7F2E8" strokeOpacity="0.58" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M119 123 C124 121 128 118 131 113" stroke="#F7F2E8" strokeOpacity="0.22" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M77 87 A 37 37 0 0 1 95 70" stroke="#E24A2A" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="134" cy="78" r="2.2" fill="#E24A2A" />
        {/* lens ring ticks */}
        <g stroke="#F7F2E8" strokeOpacity="0.26" strokeWidth="0.8" strokeLinecap="round">
          <path d="M108 69v4M108 135v4M73 104h4M139 104h4M83 79l3 3M133 129l3 3M133 79l-3 3M83 129l3-3" />
        </g>
        {/* bottom seam + strap lug */}
        <path d="M44 148h142" stroke="#F7F2E8" strokeOpacity="0.14" strokeWidth="1" strokeLinecap="round" />
        <circle cx="34" cy="98" r="3.2" fill="#1A1815" stroke="#F7F2E8" strokeOpacity="0.34" strokeWidth="0.9" />
        {/* top edge highlight */}
        <path d="M35 63 C39 60 45 59 52 59" stroke="#F7F2E8" strokeOpacity="0.32" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M181 59 C193 59 204 60 213 64" stroke="#F7F2E8" strokeOpacity="0.22" strokeWidth="1.1" strokeLinecap="round" />
      </g>
    </svg>
  );
}
