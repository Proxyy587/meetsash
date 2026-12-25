import { DownloadSimpleIcon, GithubLogoIcon } from "@phosphor-icons/react/ssr";
import { DOWNLOAD, REPO } from "@/lib/site";

const base = "inline-flex items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap transition-[background-color,transform] duration-200 active:scale-[0.98]";
const sizes = { small: "h-10 px-4 text-[15px]", large: "h-13 px-6 text-[17px]" };

export function Download({ size = "large", className = "" }: { size?: keyof typeof sizes; className?: string }) {
  return (
    <a href={DOWNLOAD} className={`${base} ${sizes[size]} bg-deep text-white hover:bg-[#b32913] ${className}`}>
      <DownloadSimpleIcon weight="bold" aria-hidden className="size-[1.1em]" />Download
    </a>
  );
}

export function Source({ size = "large", className = "" }: { size?: keyof typeof sizes; className?: string }) {
  return (
    <a href={REPO} className={`${base} ${sizes[size]} bg-panel text-ink shadow-[0_0_0_1px_rgb(16_19_26/0.1)] hover:bg-white ${className}`}>
      <GithubLogoIcon weight="fill" aria-hidden className="size-[1.2em]" />GitHub
    </a>
  );
}
