"use client";
import { useEffect, useRef, useState } from "react";
import { FEEDBACK, ISSUES, asset } from "@/lib/site";
import { Clouds, Wire } from "./cabin";
import { Glyph, type GlyphName } from "./glyph";

const OPEN = "sash:feedback", LONGEST = 3500, MOST = 3, ROOM = 1_300_000;
const KINDS: { id: string; name: string; glyph: GlyphName; asks: string }[] = [
  { id: "problem", name: "Problem", glyph: "notice", asks: "What happened, and what were you doing just before?" },
  { id: "idea", name: "Idea", glyph: "open", asks: "What would you like Sash to do?" },
  { id: "other", name: "Something else", glyph: "chat", asks: "What is on your mind?" },
];
interface Picture { id: number; blob: Blob; url: string }

/** Opens the form. A copy of the site without an address for it (see docs/feedback.md) links to GitHub instead. */
export const FeedbackButton = ({ onOpen, children, ...rest }: { onOpen?: () => void } & Pick<React.HTMLAttributes<HTMLElement>, "className" | "children" | "onPointerEnter" | "onFocus">) =>
  FEEDBACK ? <button type="button" data-glide aria-haspopup="dialog" {...rest} onClick={() => { onOpen?.(); dispatchEvent(new Event(OPEN)); }}>{children}</button> : <a href={ISSUES} data-glide {...rest}>{children}</a>;

/** Draws the picture again as a JPEG small enough to send. The copy has no place, camera or file name in it. */
async function shrink(file: Blob): Promise<Blob | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  for (const [side, quality] of [[2400, 0.84], [2000, 0.72], [1500, 0.6], [1000, 0.5]]) {
    const k = Math.min(1, side / Math.max(image.width, image.height)), c = document.createElement("canvas"), g = c.getContext("2d")!;
    c.width = Math.max(1, Math.round(image.width * k)); c.height = Math.max(1, Math.round(image.height * k));
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(image, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>(done => c.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= ROOM) return blob;
  }
  return null;
}

/** The same form as the one in the app. It keeps what you wrote until it is sent. */
export function Feedback() {
  const dialog = useRef<HTMLDialogElement>(null), pick = useRef<HTMLInputElement>(null), count = useRef(0);
  const [used, setUsed] = useState(false), [kind, setKind] = useState(KINDS[0]), [message, setMessage] = useState(""), [email, setEmail] = useState(""), [pictures, setPictures] = useState<Picture[]>([]);
  const [stage, setStage] = useState<"writing" | "sending" | "sent">("writing"), [trouble, setTrouble] = useState(""), [over, setOver] = useState(false);
  const busy = stage === "sending", left = LONGEST - message.trim().length;

  useEffect(() => {
    const open = () => { setUsed(true); setStage(s => (s === "sent" ? "writing" : s)); dialog.current!.showModal(); };
    addEventListener(OPEN, open);
    return () => removeEventListener(OPEN, open);
  }, []);

  const add = async (files: File[]) => {
    const images = files.filter(f => f.type.startsWith("image/")), room = MOST - pictures.length;
    if (!images.length || busy) return;
    setTrouble(images.length > room ? `${MOST} pictures is the most you can send.` : "");
    const made = await Promise.all(images.slice(0, room).map(shrink)), good = made.filter(b => b !== null);
    if (good.length < made.length) setTrouble("That picture could not be read.");
    setPictures(p => [...p, ...good.map(blob => ({ id: ++count.current, blob, url: URL.createObjectURL(blob) }))].slice(0, MOST));
  };
  const drop = (p: Picture) => { URL.revokeObjectURL(p.url); setPictures(all => all.filter(o => o !== p)); setTrouble(""); };

  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || !message.trim() || left < 0) return;
    const body = new FormData();
    body.append("kind", kind.id); body.append("message", message.trim()); body.append("email", email.trim());
    body.append("website", String(new FormData(e.currentTarget).get("website") ?? ""));
    pictures.forEach((p, i) => body.append("picture", p.blob, `${i + 1}.jpg`));
    setStage("sending"); setTrouble("");
    try {
      const r = await fetch(FEEDBACK, { method: "POST", body, signal: AbortSignal.timeout(45_000) });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error);
      pictures.forEach(p => URL.revokeObjectURL(p.url)); setPictures([]); setMessage(""); setStage("sent");
    } catch (e) {
      const says = e instanceof Error && !(e instanceof TypeError || e.name === "TimeoutError") && e.message;
      setStage("writing"); setTrouble(navigator.onLine ? says || "The message did not get through. Try again in a moment." : "You are offline. Your message is still here.");
    }
  };

  const close = () => dialog.current!.close(), field = "w-full rounded-control bg-white px-4 text-[16px] text-ink shadow-[0_0_0_1px_rgb(16_19_26/.14)] outline-none transition-shadow placeholder:text-quiet focus:shadow-[0_0_0_2px_var(--color-deep)]";
  return (
    <dialog ref={dialog} aria-labelledby="feedback-title" className="sheet m-auto w-[min(540px,100%-24px)] max-w-none overflow-y-auto overscroll-contain rounded-panel bg-page text-body shadow-panel"
      onMouseDown={e => { if (e.target === e.currentTarget) close(); }}
      onDragOver={e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)}
      onDrop={e => { if (e.dataTransfer.files.length) { e.preventDefault(); void add([...e.dataTransfer.files]); } setOver(false); }}
      onPaste={e => { if (!e.clipboardData.getData("text/plain") && e.clipboardData.files.length) { e.preventDefault(); void add([...e.clipboardData.files]); } }}>
      {used && (
        <div className="relative">
          <button type="button" onClick={close} aria-label="Close" className="absolute top-3 right-3 z-20 grid size-10 place-items-center rounded-full text-white transition-colors hover:bg-white/16 focus-visible:outline-white"><Glyph plain name="close" size={16} weight={2.4} /></button>
          <header className={`relative isolate overflow-hidden bg-linear-to-b from-[#2140a0] via-[#4a7ad3] to-[#9cc2f0] text-center text-white transition-[height] duration-700 ease-out ${stage === "sent" ? "h-[460px]" : "h-[190px]"}`}>
            <Clouds scene="day" art="mid" className="-bottom-[34px] -z-10 h-[104px]" />
            <div aria-hidden className={`absolute inset-x-0 -z-10 transition-[top] duration-700 ease-out ${stage === "sent" ? "top-[300px]" : "top-[106px]"}`}>
              <Wire className="top-0" />
              {["b", "d"].map((c, i) => <span key={c} className="carry absolute -top-[2px] left-0" style={{ animationDelay: `${i * -21 - 12}s` }}><img src={asset(`/scene/day-${c}.webp`)} alt="" className="sway h-[76px] w-auto max-w-none origin-[50%_10px]" /></span>)}
            </div>
            <Clouds scene="day" art="front" className="-bottom-[26px] -z-10 h-[56px] bg-[position:-300px_0]" />
            <h2 id="feedback-title" className={`font-display leading-tight tracking-[-0.025em] text-white transition-[padding] duration-700 ease-out ${stage === "sent" ? "pt-20 text-[52px]" : "pt-6 text-[35px]"}`}>{stage === "sent" ? <>Thank <em>you</em></> : <>Tell us <em>how it goes</em></>}</h2>
            <p role="status" className="mt-0.5 px-4 text-[15px] max-sm:text-[14px]">{stage === "sent" ? <>Your message has arrived.{email.trim() && <><br />If we have an answer or a question, we will email you.</>}</> : "It goes straight to the people who make Sash."}</p>
            {stage === "sent" && <button type="button" autoFocus onClick={close} className="btn-primary btn-small btn-light mt-6 focus-visible:outline-white">Done</button>}
          </header>

          {stage !== "sent" && (
            <form onSubmit={send} onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit(); }} noValidate={false} className="grid gap-4 p-6 max-sm:p-4">
              <fieldset disabled={busy} className="contents">
                <div role="group" aria-label="What is it about?" className="flex flex-wrap justify-center gap-2">
                  {KINDS.map(k => <button key={k.id} type="button" aria-pressed={k === kind} onClick={() => setKind(k)} className="chip max-sm:px-3.5"><Glyph name={k.glyph} size={18} className="-ml-0.5" />{k.name}</button>)}
                </div>
                <div className="relative">
                  <textarea autoFocus required aria-label={kind.asks} placeholder={kind.asks} value={message} onChange={e => setMessage(e.target.value)} className={`${field} block h-[136px] resize-none py-3 leading-normal`} />
                  {left < 0 && <span className="absolute right-2.5 bottom-2.5 rounded-full bg-tint px-2.5 text-[13px] font-medium text-deep">{-left} too many</span>}
                </div>
                <div className="flex h-[68px] gap-3">
                  {pictures.map(p => (
                    <span key={p.id} className="arrive relative w-[96px] shrink-0 max-sm:w-[76px]">
                      <img src={p.url} alt="Picture to send" className="size-full rounded-[12px] border-2 border-[#2a2140] bg-white object-cover" />
                      <button type="button" onClick={() => drop(p)} aria-label="Remove picture" className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-[#2a2140] text-white shadow-[0_0_0_2px_#fff]"><Glyph plain name="close" size={10} weight={3} /></button>
                    </span>
                  ))}
                  {pictures.length < MOST && (
                    <button type="button" onClick={() => pick.current!.click()} className={`group flex min-w-0 grow items-center justify-center gap-3 rounded-control border-[1.5px] border-dashed px-3 text-left text-[15px] leading-snug font-medium text-ink transition-colors hover:border-quiet hover:bg-white ${over ? "border-deep bg-white" : "border-ink/25 bg-white/50"}`}>
                      <Glyph name="picture" size={24} />{pictures.length ? "Add another" : <span>Add pictures<span className="block text-[13.5px] font-normal text-quiet">Choose, drop or paste up to {MOST}.</span></span>}
                    </button>
                  )}
                  <input ref={pick} type="file" accept="image/*" multiple hidden onChange={e => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
                </div>
                <label className="block"><input type="email" name="email" autoComplete="email" aria-label="Your email" placeholder="Your email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className={`${field} h-[46px]`} /><span className="mt-1.5 block pl-4 text-[13.5px] text-quiet">Only if you would like a reply.</span></label>
                {/* Nobody sees this one. Scripts fill it in, and that gives them away. */}
                <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
                <div className="flex min-h-[48px] items-center gap-4">
                  <p role="alert" className={`flex grow items-center gap-2 text-[14px] leading-snug ${trouble ? "text-deep" : "text-quiet"}`}>{trouble ? <><Glyph name="notice" size={19} />{trouble}</> : "Only what you see here is sent."}</p>
                  <button type="submit" disabled={busy || !message.trim() || left < 0} className="btn-primary h-[48px] px-6 text-[15.5px] disabled:pointer-events-none disabled:opacity-45">{busy ? "Sending" : "Send feedback"}</button>
                </div>
              </fieldset>
            </form>
          )}
        </div>
      )}
    </dialog>
  );
}
