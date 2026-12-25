import { DOWNLOAD, REPO } from "@/lib/site";

export const Download = ({ small = false, className = "" }: { small?: boolean; className?: string }) => <a href={DOWNLOAD} className={`btn-primary ${small ? "btn-small" : ""} ${className}`}>{small ? "Download" : "Download for Mac"}</a>;
export const Source = ({ className = "" }: { className?: string }) => <a href={REPO} className={`btn-quiet ${className}`}>View on GitHub</a>;
