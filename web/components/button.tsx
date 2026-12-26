import { DOWNLOAD, REPO } from "@/lib/site";
import { Glyph } from "./glyph";

export const Download = ({ small = false, className = "" }: { small?: boolean; className?: string }) => <a href={DOWNLOAD} className={`btn-primary ${small ? "btn-small" : ""} ${className}`}>{!small && <Glyph name="download" size={20} weight={1.9} className="-ml-1" />}{small ? "Download" : "Download for Mac"}</a>;
export const Source = ({ className = "" }: { className?: string }) => <a href={REPO} aria-label="View on GitHub" className={`btn-quiet ${className}`}><Glyph name="github" size={20} className="-ml-1" /><span><span className="max-sm:hidden">View on </span>GitHub</span></a>;
