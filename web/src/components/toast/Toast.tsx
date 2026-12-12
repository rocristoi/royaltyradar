"use client";
// Mesaj scurt jos, cu „Undo”. Pune <Toast /> o singură dată, în layout.tsx; orice pagină îl arată cu toast(text, undo).
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import "./toast.css";

const STAY = 8000; // ms pe ecran; cu mouse-ul pe el, rămâne
interface Message { text: string; undo?: () => void }

export const toast = (text: string, undo?: () => void) => window.dispatchEvent(new CustomEvent<Message>("rr:toast", { detail: { text, undo } }));

export function Toast() {
  const t = useTranslations("toast");
  const [msg, setMsg] = useState<(Message & { id: number }) | null>(null);
  const timer = useRef(0);
  const hold = useCallback(() => window.clearTimeout(timer.current), []);
  const wait = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), STAY);
  }, []);
  useEffect(() => {
    const show = (e: Event) => { setMsg({ ...(e as CustomEvent<Message>).detail, id: Date.now() }); wait(); };
    window.addEventListener("rr:toast", show);
    return () => { window.removeEventListener("rr:toast", show); hold(); };
  }, [hold, wait]);
  return (
    <div className="toast-host" role="status" aria-live="polite" onMouseEnter={hold} onMouseLeave={wait}>
      {msg && (
        <div className="toast" key={msg.id}>
          <span>{msg.text}</span>
          {msg.undo && <button type="button" onClick={() => { hold(); setMsg(null); msg.undo!(); }}>{t("undo")}</button>}
        </div>
      )}
    </div>
  );
}
