/** Everything in public/ is served from under this path. next/link adds it by itself, plain src and href do not. */
export const BASE = process.env.NEXT_PUBLIC_BASE ?? "";
export const asset = (path: string) => `${BASE}${path}`;

export const ORIGIN = process.env.NEXT_PUBLIC_ORIGIN ?? "";
export const SITE = `${ORIGIN}${BASE}`;
export const REPO = "https://github.com/Proxyy587/meetsash";
export const RELEASES = `${REPO}/releases`;
export const ISSUES = `${REPO}/issues`;
/** Where feedback goes, see docs/feedback.md. Empty in copies of the site that have no address. */
export const FEEDBACK = process.env.NEXT_PUBLIC_FEEDBACK ?? "";
/** Whether this copy of the site counts visits, see docs/stats.md. */
export const COUNTS = process.env.NEXT_PUBLIC_COUNTS === "1";
/** Vercel counts visits only for the copy that it hosts. */
export const ON_VERCEL = process.env.NEXT_PUBLIC_ON_VERCEL === "1";
export const DOWNLOAD = `${RELEASES}/latest/download/Sash.dmg`;
export const DOCS = `${REPO}/blob/main/docs`;
