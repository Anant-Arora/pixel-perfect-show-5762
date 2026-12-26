import { useEffect, useState } from "react";

export function UploadProgress({ active, done }: { active: boolean; done: boolean }) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (done) {
      setPct(100);
      return;
    }
    if (!active) {
      setPct(0);
      return;
    }
    setPct(4);
    const id = window.setInterval(() => {
      setPct((p) => (p >= 92 ? p : p + Math.max(0.6, (92 - p) * 0.06)));
    }, 200);
    return () => window.clearInterval(id);
  }, [active, done]);

  if (!active && !done) return null;
  const shown = Math.round(pct);

  return (
    <div
      className="up-progress"
      role="progressbar"
      aria-valuenow={shown}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="up-progress-head">
        <span>{done ? "Finished" : "Processing your statement…"}</span>
        <b>{shown}%</b>
      </div>
      <div className="up-track">
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
