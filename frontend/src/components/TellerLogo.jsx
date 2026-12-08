export function TellerLogo({ showText = true }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 120 120"
        fill="none"
        className="h-8 w-8 shrink-0"
        aria-hidden="true"
      >
        <rect width="120" height="120" rx="28" className="fill-primary" />
        <g stroke="#FFFFFF" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M47 41H34a6 6 0 0 0 0 12h8" />
          <path d="M62 55v30a6 6 0 0 1-12 0V57c0-13 8-17 18-17 8 0 14-5 21-13" />
          <path d="M79 26h11v11" />
          <path d="M72 67h13a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H72" />
          <path d="M72 75h19" />
          <path d="M79 83h4" />
        </g>
        <path d="M64 25c6 0 10 4 9 10-6 0-10-4-9-10Z" fill="#FFFFFF" />
      </svg>

      {showText && (
        <span className="font-heading text-lg font-bold tracking-tight text-text">
          Teller
        </span>
      )}
    </div>
  );
}
