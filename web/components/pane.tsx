import type { Media } from "@/lib/media";

const Clips = ({ children }: { children?: React.ReactNode }) => <span className="clip"><span className="clip"><span className="clip">{children}</span></span></span>;

/** One real window, drawn from its capture. lib/pane.ts moves it. */
export function PaneView({ shot, name, onScreen = true }: { shot: Media; name: string; onScreen?: boolean }) {
  return (
    <div className="pane" data-name={name} style={onScreen ? undefined : { opacity: 0 }}>
      <span className="pane-shade" />
      <span className="pane-ring"><Clips /></span>
      <span className="pane-body"><Clips>{shot.src && <img src={shot.src} width={shot.width} height={shot.height} alt="" draggable={false} fetchPriority="low" decoding="sync" />}</Clips></span>
    </div>
  );
}
