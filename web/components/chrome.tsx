"use client";
import { usePathname } from "next/navigation";

/** The menu bar and footer, on every page that is for visitors. */
export const Chrome = ({ children }: { children: React.ReactNode }) => (usePathname().startsWith("/stats") ? null : children);
