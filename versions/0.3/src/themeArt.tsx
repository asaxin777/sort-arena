import { memo } from "react";

interface BarShape {
  outline: string;
  details: string;
}

export const FESTIVAL_BARS: Partial<Record<string, BarShape>> = {
  "lunar-new-year": {
    outline: "M10 0H14V9H18V15C26 22 26 74 18 81V87H14V100H10V87H6V81C-2 74 -2 22 6 15V9H10Z",
    details: "M6 15H18M6 81H18M9 18C4 34 4 62 9 78M12 18V78M15 18C20 34 20 62 15 78",
  },
  hanami: {
    outline: "M10 100V57C6 62 2 58 1 49Q-1 41 3 35Q-1 21 5 16Q4 4 12 0Q20 4 19 16Q25 22 21 35Q25 42 23 49C22 58 18 62 14 57V100Z",
    details: "M12 94V28M12 48L5 35M12 58L19 43M8 16L10 20L7 24M15 12L17 17L14 21",
  },
  diwali: {
    outline: "M12 0C13 12 21 13 19 24Q18 31 13 31V35H21V94Q21 100 12 100Q3 100 3 94V35H11V31Q4 29 5 22Q6 15 12 0Z",
    details: "M12 11Q14 18 16 22Q15 27 12 28Q9 27 9 23ZM4 40Q12 48 20 40M7 47V89M17 53V94",
  },
  "mid-autumn": {
    outline: "M4 9Q3 0 7 0H17Q21 0 20 9Q25 12 22 23Q26 30 22 37Q26 45 22 52Q26 60 22 67Q26 75 22 82Q25 92 20 93Q20 100 16 100H8Q4 100 4 93Q-1 92 2 82Q-2 75 2 67Q-2 60 2 52Q-2 45 2 37Q-2 30 2 23Q-1 12 4 9Z",
    details: "M7 12H17V88H7ZM12 23L16 33L12 43L8 33ZM12 58L16 68L12 78L8 68Z",
  },
  "new-year": {
    outline: "M12 0L23 20H20V65L24 79L16 75H14V100H10V75H8L0 79L4 65V20H1Z",
    details: "M4 20H20M5 30L19 42M5 45L19 57M4 65H20M12 76V94",
  },
  halloween: {
    outline: "M11 0H16L14 12C22 7 24 23 24 48C24 83 21 100 12 100S0 83 0 48C0 23 2 7 10 12Z",
    details: "M10 13C3 29 4 81 10 95M14 13C21 29 20 81 14 95M12 20V87",
  },
};

const DECOR = {
  "lunar-new-year": <>
    <path d="M24 0v9" stroke="#ffd894" strokeWidth="2" />
    <path d="M13 10h22v4H13zM13 34h22v4H13zM22 38h4v9h-4z" fill="#ffc85b" />
    <path d="M14 14h20C49 18 49 30 34 34H14C-1 30-1 18 14 14Z" fill="#df4459" />
    <path d="M19 15Q9 24 19 33M24 15v18m5-18q10 9 0 18" stroke="#ffb66f" strokeWidth="1.4" fill="none" />
  </>,
  hanami: <>
    {[0, 72, 144, 216, 288].map(angle => (
      <path key={angle} transform={`rotate(${angle} 24 24)`}
        d="M24 26C13 19 13 8 19 4L24 8L29 4C35 8 35 19 24 26Z"
        fill="#ffc4df" stroke="#f49abf" strokeWidth="1" />
    ))}
    <path d="M24 24v-8m0 8 8-3m-8 3 5 7m-5-7-5 7m5-7-8-3" stroke="#c65d91" strokeWidth="1.2" />
    <circle cx="24" cy="24" r="2.5" fill="#ffe9aa" />
  </>,
  "new-year": <path d="M24 2v12m0 20v12M2 24h12m20 0h12M8 8l8 8m16 16 8 8M8 40l8-8m16-16 8-8"
    stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />,
  halloween: <>
    <path d="M24 15q-3-7 4-10" fill="none" stroke="#afbf6b" strokeWidth="4" />
    <path d="M24 15C9 7 2 19 4 29c2 13 10 15 20 13 10 2 18 0 20-13 2-10-5-22-20-14Z" fill="#ec833b" />
    <path d="M20 16C12 22 12 34 19 41m9-25c8 6 8 18 1 25" stroke="#aa4c2a" strokeWidth="2" fill="none" />
    <path d="m12 29 6-7 3 7zm15 0 3-7 6 7zm-10 3 7 3 7-3-3 7h-8z" fill="#482337" />
  </>,
  diwali: <path d="M24 2l3 16 12 6-12 5-3 17-4-17-11-5 11-6z" fill="currentColor" />,
  holi: <path d="M12 26c-9-9 4-19 12-11 8-12 22-3 16 7 10 5 2 19-9 15-6 10-22 3-19-11z" fill="currentColor" />,
  "mid-autumn": <path d="M24 10l2 12 11 2-11 2-2 12-2-12-11-2 11-2z" fill="currentColor" />,
  christmas: <path d="M24 3v42M6 13l36 22M6 35l36-22M17 7l7 7 7-7m-14 34 7-7 7 7M7 20l9-2-2-9m20 30-2-9 9-2M7 28l9 2-2 9m20-30-2 9 9 2"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />,
};

const DECOR_POSITIONS = [
  [8, 14, 34, 18, -3], [87, 9, 45, 26, -14], [35, 26, 17, 21, -8],
  [94, 48, 31, 23, -5], [16, 72, 48, 27, -17], [69, 16, 25, 17, -11],
  [54, 86, 27, 22, -7], [79, 68, 38, 25, -9], [4, 48, 24, 20, -16],
  [31, 91, 21, 19, -4], [62, 43, 20, 24, -15], [96, 85, 22, 16, -8],
] as const;

export const ThemeBackdrop = memo(function ThemeBackdrop({ theme }: { theme: string }) {
  if (!Object.hasOwn(DECOR, theme)) return null;
  const artwork = DECOR[theme as keyof typeof DECOR];
  return (
    <div className="theme-backdrop" aria-hidden="true">
      {DECOR_POSITIONS.map(([left, top, size, duration, delay], index) => (
        <svg key={index} viewBox="0 0 48 48" focusable="false"
          style={{
            left: `${left}%`, top: `${top}%`, width: size,
            animationDuration: `${theme === "new-year" ? duration / 3 : duration}s`,
            animationDelay: `${delay}s`,
          }}>
          {artwork}
        </svg>
      ))}
    </div>
  );
});
