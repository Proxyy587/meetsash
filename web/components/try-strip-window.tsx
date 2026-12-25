import { APPS, type Shots } from "@/lib/try-strip-scene";
import { asset } from "@/lib/site";
import css from "./try-strip-window.module.css";

const Cross = () => <svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" /></svg>;
const s = (n: number) => `calc(${n}px * var(--s))`;

/** A real window, drawn from its capture. `app` is an index in APPS. A Scene moves it. */
export function Window({ id, app, shots, z, lights = false, shut = false }: { id: number; app: number; shots: Shots; z?: number; lights?: boolean; shut?: boolean }) {
  const a = APPS[app], shot = shots[a.key], cuts = a.cuts, height = shot.height;
  const piece = (from: number, to: number) => ({ width: s(to - from), backgroundImage: `url(${shot.src})`, backgroundSize: `${s(shot.width)} ${s(height)}`, backgroundPosition: `${s(-from)} 0` });
  return (
    <div data-win={id} data-app={app} className={css.win} style={z === undefined ? undefined : { zIndex: z }}>
      <div data-part="inner" style={{ opacity: 0 }}>
        <span data-part="shade" className={css.shade} />
        <div data-part="body" className={css.body}>
          <div data-clip=""><div data-clip=""><div data-clip="">
            <div data-clip="" className={`${css.inside} ${css[a.key] ?? ""}`}>
              {shot.src && <img data-part="pic" src={shot.src} width={shot.width} height={height} alt="" draggable={false} decoding="async" className={css.pic} />}
              {shot.src && cuts && (
                <span data-part="bar" className={css.bar} style={{ height: s(a.bar) }}>
                  <i style={piece(0, cuts[0])} />
                  {cuts[2] > 0 && <i data-part="mid" style={piece(cuts[1], cuts[2])} />}
                  <i data-part="end" style={piece(cuts[3], shot.width)} />
                </span>
              )}
              {lights && <>
                <span data-light="close" className={css.light} style={{ left: s(a.light), top: s(a.light) }}><Cross /></span>
                <span data-light="zoom" className={css.light} style={{ left: s(a.zoom), top: s(a.light) }}><svg viewBox="0 0 12 12"><path d="M1 6h10M3.4 3.4L1 6l2.4 2.6M8.6 3.4L11 6 8.6 8.6" /></svg></span>
              </>}
            </div>
          </div></div></div>
        </div>
        {shut && <span className={css.shut}><Cross /></span>}
      </div>
    </div>
  );
}

/** The border around the window in focus. One for each screen. */
export const Ring = () => <span data-part="ring" className={css.ring}><span data-clip=""><span data-clip=""><span data-clip=""><span data-clip="" className={css.paint} /></span></span></span></span>;

/** An app icon, cut from the picture of the real board. */
export const Icon = ({ app, size = 18 }: { app: number; size?: number }) => <span aria-hidden className={css.icon} style={{ "--n": app, "--i": `${size}px`, backgroundImage: `url(${asset("/media/board.webp")})` } as React.CSSProperties} />;
