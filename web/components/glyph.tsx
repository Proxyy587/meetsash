// Icons drawn for Sash. Same idea as the logo: rounded panes, thin lines, and one pane lit.
// Parts with data-m move a little when you point at the thing the icon belongs to (see globals.css).
import type { ReactNode } from "react";

const lit = { fill: "var(--lit)", stroke: "none" } as const;
const dot = { fill: "currentColor", stroke: "none" } as const;

const DRAWN = {
  strip: <><rect x="1.5" y="6" width="5" height="12" rx="2" data-m="left" /><rect x="8.5" y="5.2" width="7" height="13.6" rx="2.2" style={lit} /><rect x="17.5" y="6" width="5" height="12" rx="2" data-m="right" /></>,
  widths: <><rect x="2.5" y="5" width="19" height="14" rx="3" /><rect x="5" y="7.5" width="7" height="9" rx="1.4" style={lit} data-m="wide" /><path d="M15 12h4M17.4 10.2 19.2 12l-1.8 1.8" data-m="right" /></>,
  stack: <><rect x="4.5" y="3.5" width="15" height="7.5" rx="2.2" data-m="up" /><rect x="4.5" y="13" width="15" height="7.5" rx="2.2" style={lit} data-m="down" /></>,
  layouts: <><rect x="3" y="3.5" width="8" height="7.5" rx="2" data-m="up" /><rect x="13" y="3.5" width="8" height="7.5" rx="2" style={lit} data-m="right" /><rect x="3" y="13" width="8" height="7.5" rx="2" data-m="left" /><rect x="13" y="13" width="8" height="7.5" rx="2" data-m="down" /></>,
  slide: <><path d="M2 9h4M3.5 12H6M2 15h4" data-m="left" /><rect x="8.5" y="5.2" width="8" height="13.6" rx="2.2" style={lit} data-m="right" /><path d="M22 6h-.6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h.6" /></>,
  open: <><rect x="1.2" y="6" width="5.2" height="12" rx="2" data-m="left" /><rect x="17.6" y="6" width="5.2" height="12" rx="2" data-m="right" /><path d="M12 9v6M9 12h6" stroke="var(--lit)" strokeWidth="2.2" data-m="grow" /></>,
  hand: <><path d="M8.2 13.5V5.9a1.6 1.6 0 0 1 3.2 0v5M11.4 10.6a1.5 1.5 0 0 1 3 0v1M14.4 11.4a1.5 1.5 0 0 1 3 0v1M17.4 12.3a1.4 1.4 0 0 1 2.8 0v3.2a5.5 5.5 0 0 1-5.5 5.5h-1.6a5.5 5.5 0 0 1-4.3-2l-3.6-4.6a1.6 1.6 0 0 1 2.4-2l.6.6" /><circle cx="9.8" cy="5.9" r="3.6" style={{ ...lit, opacity: 0.35 }} data-m="grow" /></>,
  back: <><rect x="10" y="4.5" width="11.5" height="15" rx="2.6" /><path d="M7 9 3.5 12 7 15M4 12h10" stroke="var(--lit)" strokeWidth="2" data-m="left" /></>,
  float: <><path d="M17.5 15.5v1.8a2.7 2.7 0 0 1-2.7 2.7H5.2a2.7 2.7 0 0 1-2.7-2.7v-5.6A2.7 2.7 0 0 1 5.2 9h.9" /><rect x="8.5" y="3.8" width="13" height="9.4" rx="2.4" style={lit} data-m="up" /></>,
  keys: <><rect x="2.5" y="5" width="19" height="14" rx="3" /><path d="M6.5 9.2h.01M10.2 9.2h.01M13.8 9.2h.01M17.5 9.2h.01M6.5 12.2h.01M17.5 12.2h.01" strokeWidth="2.1" /><rect x="8.4" y="12.8" width="7.2" height="3.4" rx="1.2" style={lit} data-m="down" /></>,
  touch: <><rect x="2.5" y="4.5" width="19" height="15" rx="3.2" /><g data-m="right"><circle cx="8.6" cy="10" r="2" style={lit} /><circle cx="13.4" cy="10" r="2" style={lit} /></g><path d="M7 15.4h9.6M15 13.8l1.7 1.6-1.7 1.6" /></>,
  board: <><path d="M2.5 5.5h19" /><circle cx="16.5" cy="5.5" r="2.3" style={lit} data-m="grow" /><path d="M8 11.7A2.2 2.2 0 0 1 10.2 9.5h9.1a2.2 2.2 0 0 1 2.2 2.2v6.1a2.2 2.2 0 0 1-2.2 2.2h-9.1A2.2 2.2 0 0 1 8 17.8zM11.2 13h3M11.2 16.5h7" /></>,
  file: <><path d="M13.5 3H7.2A2.2 2.2 0 0 0 5 5.2v13.6A2.2 2.2 0 0 0 7.2 21h9.6a2.2 2.2 0 0 0 2.2-2.2V8.5zM13.5 3v3.3a2.2 2.2 0 0 0 2.2 2.2H19M8.5 17h4" /><rect x="8.5" y="11.3" width="7" height="2.8" rx="1.1" style={lit} data-m="wide" /></>,
  terminal: <><rect x="2.5" y="4.5" width="19" height="15" rx="3" /><path d="m6.5 9 3 3-3 3" data-m="right" /><rect x="12" y="13.3" width="5.5" height="2.4" rx="1" style={lit} data-m="wide" /></>,
  display: <><rect x="2.5" y="3.5" width="19" height="13" rx="2.8" /><path d="M8.5 20.5h7M12 16.7v3.6" /><rect x="9" y="6" width="6" height="8" rx="1.5" style={lit} data-m="right" /></>,
  zero: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="2.7" ry="4.1" stroke="var(--lit)" strokeWidth="2.2" data-m="grow" /></>,
  notice: <><path d="M12 2.8 4.5 5.6v5.8c0 4.5 3 7.9 7.5 9.8 4.5-1.9 7.5-5.3 7.5-9.8V5.6z" /><path d="M12 7.8v4.6M12 15.8h.01" stroke="var(--lit)" strokeWidth="2.3" data-m="up" /></>,
  safe: <><path d="M12 2.8 4.5 5.6v5.8c0 4.5 3 7.9 7.5 9.8 4.5-1.9 7.5-5.3 7.5-9.8V5.6z" /><path d="m8.7 11.9 2.4 2.4 4.3-4.7" stroke="var(--lit)" strokeWidth="2.3" data-m="grow" /></>,
  private: <><path d="M2.5 12c2.3-4 5.6-6 9.5-6s7.2 2 9.5 6c-2.3 4-5.6 6-9.5 6s-7.2-2-9.5-6z" /><circle cx="12" cy="12" r="2.6" style={dot} /><path d="m4.5 19.5 15-15" stroke="var(--lit)" strokeWidth="2.3" data-m="grow" /></>,
  chip: <><rect x="5.5" y="5.5" width="13" height="13" rx="2.8" /><path d="M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3" /><rect x="9" y="9" width="6" height="6" rx="1.5" style={lit} data-m="grow" /></>,
  still: <><rect x="5" y="10.5" width="14" height="10" rx="2.8" /><path d="M8 10.5V7.3a4 4 0 0 1 8 0v3.2" data-m="up" /><rect x="10.8" y="13.6" width="2.4" height="3.8" rx="1.2" style={lit} /></>,
  settings: <><path d="M3 7.5h6M16 7.5h5M3 16.5h5M15 16.5h6" /><circle cx="12.5" cy="7.5" r="2.7" style={lit} data-m="right" /><circle cx="11.5" cy="16.5" r="2.7" data-m="left" /></>,
  power: <><path d="M7.2 6.3a8 8 0 1 0 9.6 0" /><path d="M12 3v8" stroke="var(--lit)" strokeWidth="2.2" data-m="down" /></>,
  moon: <path d="M19.8 14.3A8.3 8.3 0 0 1 9.7 4.2a8.3 8.3 0 1 0 10.1 10.1z" />,
  window: <><rect x="2.5" y="4.5" width="19" height="15" rx="3" /><path d="M2.5 9h19M5.7 6.8h.01M8 6.8h.01" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" stroke="var(--lit)" strokeWidth="2.3" data-m="right" /></>,
  copy: <><rect x="8.5" y="8.5" width="12" height="12" rx="2.6" /><path d="M15.5 5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" data-m="left" /></>,
  download: <><path d="M3.5 14.5v2.8A3.2 3.2 0 0 0 6.7 20.5h10.6a3.2 3.2 0 0 0 3.2-3.2v-2.8" /><path d="M12 3.5v11M7.4 10.2l4.6 4.6 4.6-4.6" stroke="var(--lit)" strokeWidth="2.2" data-m="down" /></>,
  book: <><path d="M12 6.4C10 4.9 7.4 4.3 3.9 4.5A1.4 1.4 0 0 0 2.5 5.9v10.7A1.4 1.4 0 0 0 3.9 18c3.5-.2 6.1.4 8.1 2 2-1.6 4.6-2.2 8.1-2a1.4 1.4 0 0 0 1.4-1.4V5.9a1.4 1.4 0 0 0-1.4-1.4c-3.5-.2-6.1.4-8.1 1.9zM12 6.4V20" /><path d="M15.2 9.4c1-.4 2-.6 3.1-.7M15.2 13c1-.4 2-.6 3.1-.7" stroke="var(--lit)" strokeWidth="2.2" data-m="right" /></>,
  compare: <><rect x="2.5" y="4.5" width="8" height="15" rx="2.4" data-m="left" /><rect x="13.5" y="8.5" width="8" height="11" rx="2.4" style={lit} data-m="up" /></>,
  chat: <><path d="M6.3 3.8h11.4a3.3 3.3 0 0 1 3.3 3.3v6.6a3.3 3.3 0 0 1-3.3 3.3h-5.2L8 20.6V17H6.3A3.3 3.3 0 0 1 3 13.7V7.1a3.3 3.3 0 0 1 3.3-3.3zM15.4 12.9h1.8" /><rect x="6.8" y="7.6" width="7.4" height="3.2" rx="1.2" style={lit} data-m="wide" /></>,
  picture: <><rect x="2.5" y="4.5" width="19" height="15" rx="3" /><path d="m3.4 17.4 5-5.1a1.6 1.6 0 0 1 2.3 0l3 3.1 1.5-1.5a1.6 1.6 0 0 1 2.3 0l3.2 3.3" /><circle cx="15.8" cy="9" r="1.9" style={lit} data-m="up" /></>,
  people: <><path d="M2.8 19.5v-.8a5.2 5.2 0 0 1 5.2-5.2h1a5.2 5.2 0 0 1 5.2 5.2v.8M16.4 13.7a5.2 5.2 0 0 1 4.8 5v.8M15.3 4.6a3.4 3.4 0 0 1 0 6.6" data-m="right" /><circle cx="8.5" cy="7.9" r="3.5" style={lit} data-m="up" /></>,
  map: <><path d="M2 4.5h20M2 14h20" /><rect x="4" y="6.8" width="6.4" height="4.8" rx="1.6" data-m="left" /><rect x="13.6" y="6.8" width="6.4" height="4.8" rx="1.6" style={lit} data-m="right" /><rect x="8.8" y="16.3" width="6.4" height="4.8" rx="1.6" data-m="down" /></>,
  saved: <><path d="M5.5 5.7A2.7 2.7 0 0 1 8.2 3h7.6a2.7 2.7 0 0 1 2.7 2.7V21L12 16.6 5.5 21z" /><rect x="8.8" y="6.6" width="6.4" height="4.6" rx="1.4" style={lit} data-m="up" /></>,
  aside: <><path d="M6.5 5H4.2A2.2 2.2 0 0 0 2 7.2v9.6A2.2 2.2 0 0 0 4.2 19h2.3" data-m="left" /><path d="M17.5 5h2.3A2.2 2.2 0 0 1 22 7.2v9.6a2.2 2.2 0 0 1-2.2 2.2h-2.3" data-m="right" /><circle cx="12" cy="12" r="3" style={lit} data-m="grow" /></>,
  station: <><path d="M2.5 3.5h19M12 3.5V8" /><rect x="5" y="8" width="14" height="12" rx="2.8" /><rect x="7.6" y="10.6" width="4" height="6.8" rx="1.2" style={lit} data-m="down" /><path d="M14 12h2.4M14 16h2.4" /></>,
  code: <><path d="m7.5 7-5 5 5 5M16.5 7l5 5-5 5" /><path d="m13.6 5-3.2 14" stroke="var(--lit)" strokeWidth="2.2" data-m="grow" /></>,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  plus: <path d="M12 4.5v15M4.5 12h15" />,
  close: <path d="m5.5 5.5 13 13M18.5 5.5l-13 13" />,
  menu: <><path d="M3.5 8h17" /><path d="M3.5 16h11" /></>,
  down: <path d="m5 9 7 7 7-7" />,
  right: <path d="M4 12h15.5M13 5.5l6.5 6.5-6.5 6.5" data-m="right" />,
  rise: <path d="M12 20V4.5M5.5 11 12 4.5l6.5 6.5" />,
  fall: <path d="M12 4v15.5M5.5 13l6.5 6.5 6.5-6.5" />,
  play: <path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7z" style={dot} />,
  // GitHub's own mark, which must not be redrawn.
  github: <path transform="scale(1.5)" style={dot} d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />,
} satisfies Record<string, ReactNode>;

export type GlyphName = keyof typeof DRAWN;

/** `plain` draws the lit part in the text colour, for buttons and small controls. */
export const Glyph = ({ name, size = 24, plain = false, weight = 1.7, className = "" }: { name: GlyphName; size?: number; plain?: boolean; weight?: number; className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" className={`glyph shrink-0 ${className}`} style={plain ? { "--lit": "currentColor" } as React.CSSProperties : undefined}>{DRAWN[name]}</svg>
);
