import { memo } from "react";

interface BarShape {
  outline: string;
  highlight: string;
  inlay: string;
  details: string;
  enamel: readonly [string, string, string];
  trim: string;
  accent: string;
  ink: string;
}

export const FESTIVAL_BARS: Partial<Record<string, BarShape>> = {
  "lunar-new-year": {
    outline: "M11 0H13V10H19V17C25 24 25 68 19 78V85H14V90H16V96L12 100L8 96V90H10V85H5V78C-1 68-1 24 5 17V10H11Z",
    highlight: "M5 20C1 33 2 63 6 75L9 75C5 61 5 33 9 20Z",
    inlay: "M5 11H19V17H5ZM5 78H19V85H5ZM11 87H13V92H15V96L12 100L9 96V92H11Z",
    details: "M9 19C6 33 6 61 9 76M15 19C18 33 18 61 15 76M12 20V31M12 65V75M12 35L17 48L12 61L7 48Z",
    enamel: ["#721e40", "#ff654e", "#a92944"],
    trim: "#ffdc77",
    accent: "#ffe2a0",
    ink: "#ffdc91",
  },
  hanami: {
    outline: "M8 100L10 73L9 62Q3 66 2 54Q-1 49 1 40Q0 34 3 30Q1 23 5 18Q4 12 7 8Q8 3 12 0Q16 3 17 8Q20 10 19 18Q23 22 21 30Q24 33 23 40Q25 49 22 54Q21 66 15 62L14 73L16 100Z",
    highlight: "M2 45Q2 29 7 21Q6 11 12 3Q17 11 15 18Q13 13 11 22Q8 32 7 46Q5 53 2 45Z",
    inlay: "M8 100L11 77L10 59L5 40L10 48L11 36L12 15L13 36L13 54L19 41L15 62L13 77L16 100Z",
    details: "M5 26l2-5 2 5-2 4ZM16 15l2 4-2 5-2-5ZM17 32l2-4 2 4-2 5ZM4 49l2-5 2 5-2 5ZM17 53l2-4 2 4-2 5Z",
    enamel: ["#ad466f", "#ffbdd8", "#c75489"],
    trim: "#ffe0ec",
    accent: "#8a4554",
    ink: "#fff0d9",
  },
  diwali: {
    outline: "M12 0C13 10 21 13 20 22Q19 29 14 31V37Q18 36 21 39V94Q21 100 12 100Q3 100 3 94V39Q6 36 10 37V31Q4 28 4 22Q5 13 12 0Z",
    highlight: "M5 43Q7 45 8 44V94L5 92Z",
    inlay: "M12 0C13 10 21 13 20 22Q19 30 12 31Q5 29 4 22Q5 13 12 0ZM13 39Q17 38 20 40V58Q18 62 17 57L16 48Q15 51 14 47Z",
    details: "M12 11Q18 22 12 27Q7 23 12 11ZM12 27V38M5 42Q11 49 19 42M7 88Q12 92 17 88",
    enamel: ["#bc6643", "#fff0cb", "#d8a36b"],
    trim: "#ffe5a2",
    accent: "#ff9d32",
    ink: "#fff4bd",
  },
  "mid-autumn": {
    outline: "M4 9Q3 0 7 0H17Q21 0 20 9Q25 12 22 23Q26 30 22 37Q26 45 22 52Q26 60 22 67Q26 75 22 82Q25 92 20 93Q20 100 16 100H8Q4 100 4 93Q-1 92 2 82Q-2 75 2 67Q-2 60 2 52Q-2 45 2 37Q-2 30 2 23Q-1 12 4 9Z",
    highlight: "M5 13Q7 5 11 5L9 10Q5 38 5 70L3 77Q1 49 5 13Z",
    inlay: "M7 10H17Q19 10 19 16V85Q19 90 17 90H7Q5 90 5 85V16Q5 10 7 10Z",
    details: "M8 10H16Q19 10 19 17V83Q19 90 16 90H8Q5 90 5 83V17Q5 10 8 10ZM12 24Q16 31 17 38Q17 46 12 51Q7 46 7 38Q8 31 12 24ZM12 31V44M10 38H14M12 61L15 68L12 75L9 68Z",
    enamel: ["#743b26", "#ffc979", "#b26835"],
    trim: "#ffdc9a",
    accent: "#bf733d",
    ink: "#ffe09f",
  },
  "new-year": {
    outline: "M12 0L23 18Q25 20 21 23H19V65L24 77V82L15 77H13V90Q14 94 12 100Q9 96 11 91V77H9L0 82V77L5 65V23H3Q-1 20 1 18Z",
    highlight: "M7 25L9 23V64L7 70Z",
    inlay: "M12 0L23 18Q25 20 21 23H3Q-1 20 1 18ZM5 30L19 43V48L5 35ZM5 50L19 63V68L5 55ZM11 85H13V90Q14 94 12 100Q9 96 11 91Z",
    details: "M4 19H20M6 69H18M12 5L17 16M12 72V80",
    enamel: ["#403485", "#ac99ff", "#6147ae"],
    trim: "#f8d49b",
    accent: "#ffd078",
    ink: "#fff2bc",
  },
  halloween: {
    outline: "M10 0H16L14 13C22 8 24 25 24 48C24 77 22 97 16 98Q12 102 8 98C2 97 0 77 0 48C0 25 2 8 10 13Z",
    highlight: "M8 16C3 26 2 50 5 72L7 76C5 50 6 28 10 16Z",
    inlay: "M10 0H16L14 14H10ZM5 44L9 33L10 45ZM14 45L15 33L19 44ZM6 53L10 57L12 53L15 57L18 52L16 65H8Z",
    details: "M9 16C4 27 4 81 9 94M15 16C20 27 20 81 15 94M12 21V30M12 73V93",
    enamel: ["#a13e24", "#ffbb5d", "#df592a"],
    trim: "#ffc583",
    accent: "#4d252c",
    ink: "#99502f",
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

const BRAND_EMBLEMS = {
  ...DECOR,
  coral: <path d="M5 32h38v7H5zM9 27a15 15 0 0 1 30 0Z" fill="#ff947c"
    stroke="#ffe0a8" strokeWidth="2" strokeLinejoin="round" />,
  ocean: <path d="M3 26c10 0 10-12 19-12 8 0 9 9 17 9h6v11h-7c-9 0-11-8-17-8-7 0-8 10-18 10z"
    fill="#76e1ee" stroke="#d3fff9" strokeWidth="2" strokeLinejoin="round" />,
  aurora: <path d="M6 37C14 16 31 7 42 9C30 16 24 31 17 39ZM19 38C30 26 37 25 44 24C37 30 34 35 30 39Z"
    fill="#9ae9d9" stroke="#dbbaff" strokeWidth="2" strokeLinejoin="round" />,
  "mid-autumn": <path d="M29 6a18 18 0 1 0 12 26A16 16 0 0 1 29 6Z" fill="#ffda85" stroke="#fff0b4" strokeWidth="2" />,
};

export function ThemeEmblem({ theme }: { theme: string }) {
  if (!Object.hasOwn(BRAND_EMBLEMS, theme)) return null;
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {BRAND_EMBLEMS[theme as keyof typeof BRAND_EMBLEMS]}
    </svg>
  );
}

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

export function candyCanePath(x: number, y: number, width: number, height: number): string {
  const hook = Math.min(width, height / 2);
  const stem = hook * 0.36;
  return `M${x} ${y + height} V${y + hook / 2}
    A${hook / 2} ${hook / 2} 0 0 1 ${x + hook} ${y + hook / 2}
    V${y + hook * 0.7} H${x + hook - stem} V${y + hook / 2}
    A${hook / 2 - stem} ${hook / 2 - stem} 0 0 0 ${x + stem} ${y + hook / 2}
    V${y + height} Z`;
}
