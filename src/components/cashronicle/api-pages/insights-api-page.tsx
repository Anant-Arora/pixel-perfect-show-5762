import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { PillButton } from "@/components/cashronicle/shared";
import { getInsights } from "@/lib/api";
import type { SpendingAnalysisResponse } from "@/lib/api-types";
import "./api-pages.css";

export function InsightsApiPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<SpendingAnalysisResponse | null>(null);

  async function loadInsights() {
    setLoading(true);
    setError(null);

    try {
      const response = await getInsights();
      setAnalysis(response);
    } catch (loadError) {
      setAnalysis(null);
      setError(loadError instanceof Error ? loadError.message : "Could not load insights.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadInsights();
  }, []);

  return (
    <main className="cr-content api-stack">
      <section className="api-card">
        <h2>Spending insights</h2>
        <p className="api-muted">
          Cautious observations from your uploaded summary. You stay in control of any changes.
        </p>

        <PillButton type="button" variant="secondary" onClick={() => void loadInsights()} disabled={loading}>
          Refresh
        </PillButton>

        {loading ? (
          <p className="api-status" data-tone="loading" role="status">
            <LoaderCircle size={16} className="inline animate-spin" aria-hidden /> Loading insights…
          </p>
        ) : null}

        {error ? (
          <p className="api-status" data-tone="error" role="alert">
            {error}
          </p>
        ) : null}

        {analysis && !loading ? (
          <div className="api-status" data-tone="success">
            <p>{analysis.summary}</p>

            {analysis.data_facts.length ? (
              <>
                <strong>Data facts</strong>
                <ul className="api-list">
                  {analysis.data_facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </>
            ) : null}

            {analysis.observations.length ? (
              <>
                <strong>Observations</strong>
                <ul className="api-list">
                  {analysis.observations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            ) : null}

            {analysis.optional_suggestions.length ? (
              <>
                <strong>Optional suggestions</strong>
                <ul className="api-list">
                  {analysis.optional_suggestions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            ) : null}

            {analysis.limitations.length ? (
              <>
                <strong>Limitations</strong>
                <ul className="api-list">
                  {analysis.limitations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}
