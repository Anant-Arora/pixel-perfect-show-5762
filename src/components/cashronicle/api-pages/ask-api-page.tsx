import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { PillButton } from "@/components/cashronicle/shared";
import { askQuestion } from "@/lib/api";
import type { ChatAnswerResponse } from "@/lib/api-types";
import "./api-pages.css";

export function AskApiPage() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<ChatAnswerResponse | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) {
      setError("Enter a question about your uploaded data.");
      return;
    }

    setLoading(true);
    setError(null);
    setAnswer(null);

    try {
      const response = await askQuestion(trimmed);
      setAnswer(response);
    } catch (askError) {
      setError(askError instanceof Error ? askError.message : "Could not get an answer.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="cr-content api-stack">
      <section className="api-card">
        <h2>Ask about your data</h2>
        <p className="api-muted">
          Questions use your saved statement summary. Answers are cautious and educational, not personal advice.
        </p>

        <form className="api-stack" onSubmit={(event) => void onSubmit(event)}>
          <label className="cr-field">
            <span>Your question</span>
            <textarea
              className="cr-input"
              rows={4}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="e.g. Which category had the highest spending?"
            />
          </label>
          <PillButton type="submit" disabled={loading}>
            {loading ? (
              <>
                <LoaderCircle size={16} className="inline animate-spin" aria-hidden /> Thinking…
              </>
            ) : (
              "Ask"
            )}
          </PillButton>
        </form>

        {error ? (
          <p className="api-status" data-tone="error" role="alert">
            {error}
          </p>
        ) : null}

        {answer ? (
          <div className="api-status" data-tone="success">
            <p>{answer.answer}</p>
            {answer.data_facts?.length ? (
              <>
                <strong>Data facts</strong>
                <ul className="api-list">
                  {answer.data_facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </>
            ) : null}
            {answer.safety_note ? (
              <p className="api-muted" style={{ marginTop: 12 }}>
                <strong>Safety note:</strong> {answer.safety_note}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}
