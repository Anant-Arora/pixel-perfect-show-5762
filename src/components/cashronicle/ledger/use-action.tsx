import { useState, useRef } from "react";
export function useAction() {
  const lock = useRef(false);
  const [busy, set] = useState(false),
    [message, note] = useState("");
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    note("");
    try {
      await fn();
    } catch (e) {
      note(e instanceof Error ? e.message : "Action failed. Try again.");
    } finally {
      lock.current = false;
      set(false);
    }
  }
  return {
    run,
    busy,
    note,
    status: (
      <>
        {busy && <progress aria-label="Processing" />}
        {message && <p role="alert">{message}</p>}
      </>
    ),
  };
}
