import { useNavigate } from "@tanstack/react-router";
import { Send, Sparkles } from "lucide-react";
import { useState } from "react";

const CHIPS = ["Where do I spend most?", "What should I review?", "Which payments look recurring?"];

export function AskBar() {
  const navigate = useNavigate();
  const [text, setText] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    // The chat page will read this question once the Ask page is built.
    try {
      sessionStorage.setItem("cr-pending-question", text.trim());
    } catch {
      /* ignore */
    }
    void navigate({ to: "/ask" });
  }

  return (
    <section className="hm-card hm-ask">
      <div className="hm-row">
        {CHIPS.map((chip) => (
          <button key={chip} type="button" className="hm-pill" onClick={() => setText(chip)}>
            {chip}
          </button>
        ))}
      </div>
      <form className="hm-askform" onSubmit={submit}>
        <Sparkles size={18} color="#27B59A" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask Cashronicle anything…"
          aria-label="Ask Cashronicle"
        />
        <button type="submit" className="hm-pill hm-pill-lime" aria-label="Send question">
          <Send size={16} />
        </button>
      </form>
    </section>
  );
}
