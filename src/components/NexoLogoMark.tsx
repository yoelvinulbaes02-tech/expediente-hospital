import React from 'react'

export function NexoIsotipo({
  className = 'h-11 w-11 shrink-0',
}: {
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="NEXO Isotipo"
    >
      <defs>
        <linearGradient id="nexoSwooshGrad" x1="8" y1="88" x2="112" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#592534" />
          <stop offset="48%" stopColor="#A86E78" />
          <stop offset="100%" stopColor="#D1B399" />
        </linearGradient>
      </defs>

      {/* Cruz médica principal */}
      <path
        d="M44 14C40.5 14 38 16.5 38 20V36H22C18.5 36 16 38.5 16 42V74C16 77.5 18.5 80 22 80H38V96C38 99.5 40.5 102 44 102H76C79.5 102 82 99.5 82 96V80H98C101.5 80 104 77.5 104 74V42C104 38.5 101.5 36 98 36H82V20C82 16.5 79.5 14 76 14H44Z"
        className="stroke-[#592534] dark:stroke-[#F2ECEF]"
        strokeWidth="6.5"
        strokeLinejoin="round"
      />

      {/* Silueta izquierda (Dusty Mauve) */}
      <circle cx="34" cy="53" r="6.5" fill="#A86E78" />
      <path
        d="M23.5 74C23.5 66.8 28.2 62 34 62C39.8 62 44.5 66.8 44.5 74H23.5Z"
        fill="#A86E78"
      />

      {/* Silueta derecha (Champagne Sand) */}
      <circle cx="86" cy="53" r="6.5" fill="#D1B399" />
      <path
        d="M75.5 74C75.5 66.8 80.2 62 86 62C91.8 62 96.5 66.8 96.5 74H75.5Z"
        fill="#D1B399"
      />

      {/* Médico central (Burgundy Wine en claro / Marfil en oscuro) */}
      <circle cx="60" cy="43" r="9" className="fill-[#592534] dark:fill-[#F5F2F6]" />
      <path
        d="M43 79C43 65.5 50.6 56.5 60 56.5C69.4 56.5 77 65.5 77 79V87H43V79Z"
        className="fill-[#592534] dark:fill-[#F5F2F6]"
      />

      {/* Estetoscopio central */}
      <path
        d="M53.5 58V67C53.5 70.8 56.4 73.5 60 73.5C63.6 73.5 66.5 70.8 66.5 67V58"
        className="stroke-white dark:stroke-[#2A202E]"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle
        cx="66.5"
        cy="65.5"
        r="3.2"
        className="fill-[#592534] dark:fill-[#F5F2F6] stroke-white dark:stroke-[#2A202E]"
        strokeWidth="2.2"
      />

      {/* Arco envolvente (Swoosh) */}
      <path
        d="M12 81C19 96 46 95 75 77C98 62 110 42 103 28C109 35 113 48 104 64C92 85 60 105 27 101C16 99.5 10 92 12 81Z"
        fill="url(#nexoSwooshGrad)"
      />
    </svg>
  )
}

export function NexoPulseLine({
  className = 'w-full h-2',
}: {
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 160 12"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M0 6 H65" className="text-[#D1B399] dark:text-[#D1B399]/75" stroke="currentColor" />
      <path d="M65 6 L69 1 L73 11 L77 2 L81 9 L84 6" className="text-[#592534] dark:text-[#67C3C1]" stroke="currentColor" />
      <path d="M84 6 H160" className="text-[#D1B399] dark:text-[#D1B399]/75" stroke="currentColor" />
    </svg>
  )
}
