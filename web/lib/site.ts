/** Everything in public/ is served from under this path. next/link adds it by itself, plain src and href do not. */
export const BASE = process.env.NEXT_PUBLIC_BASE ?? "";
export const asset = (path: string) => `${BASE}${path}`;

export const ORIGIN = process.env.NEXT_PUBLIC_ORIGIN ?? "";
export const SITE = `${ORIGIN}${BASE}`;
export const REPO = "https://github.com/Proxyy587/meetsash";
export const RELEASES = `${REPO}/releases`;
export const ISSUES = `${REPO}/issues`;
export const DOWNLOAD = `${RELEASES}/latest/download/Sash.dmg`;
export const DOCS = `${REPO}/blob/main/docs`;
