import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDownToLine,
  Check,
  CircleCheck,
  FileSpreadsheet,
  FileUp,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { PillButton } from "@/components/cashronicle/shared";
import { uploadTransactions } from "@/services/transaction-upload";
import type { UploadResult } from "@/services/transaction-upload";
import "./upload.css";

type SimulatedState =
  | "none"
  | "success"
  | "partial"
  | "rejected"
  | "unsupported"
  | "empty"
  | "large"
  | "processing-failure";

type UploadError = {
  title: string;
  message: string;
  nextStep: string;
};

const sampleRows = [
  ["2026-01-03", "UPI/COFFEE HOUSE", "180.00", "", "49820.00"],
  ["2026-01-05", "GROCERY MART", "1,245.50", "", "48574.50"],
  ["2026-01-07", "MONTHLY PAYROLL", "", "45,000.00", "93574.50"],
  ["2026-01-09", "CITY METRO", "96.00", "", "93478.50"],
  ["2026-01-12", "STREAMING SERVICE", "499.00", "", "92979.50"],
  ["2026-01-14", "FRESH MARKET", "820.00", "", "92159.50"],
  ["2026-01-14", "FRESH MARKET", "820.00", "", "92159.50"],
  ["2026-01-17", "PHARMACY", "320.00", "", "91839.50"],
  ["2026-01-19", "RIDESHARE", "275.00", "", "91564.50"],
  ["2026-01-22", "BOOK SHOP", "1,150.00", "", "90414.50"],
  ["2026-01-24", "MOBILE BILL", "799.00", "", "89615.50"],
  ["2026-01-26", "GYM MEMBERSHIP", "1,250.00", "", "88365.50"],
  ["2026-01-28", "LOCAL CAFE", "", "", "88365.50"],
  ["2026-01-30", "ONLINE STORE", "2,499.00", "", "85866.50"],
  ["2026-01-31", "WATER BILL", "640.00", "", "85226.50"],
];

const demoCsv = [
  "Date,Description,Debit,Credit,Balance",
  ...sampleRows.map((row) =>
    row.map((value) => `"${value}"`).join(","),
  ),
].join("\n");

function downloadSample() {
  const blob = new Blob([demoCsv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cashronicle-sample.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: string) {
  if (!value) return "—";

  const date = new Date(`${value}T00:00:00Z`);

  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date);
}

function displayError(
  type: Exclude<
    SimulatedState,
    "none" | "success" | "partial" | "rejected"
  >,
): UploadError {
  switch (type) {
    case "unsupported":
      return {
        title: "This file type is not supported.",
        message: "Choose a CSV file to review transaction rows.",
        nextStep: "Select a .csv file or download the sample file.",
      };
    case "empty":
      return {
        title: "This file is empty.",
        message: "There is no transaction data to read.",
        nextStep: "Choose a CSV with transaction rows or use the sample file.",
      };
    case "large":
      return {
        title: "This file is larger than 5 MB.",
        message: "The selected file is over the current upload limit.",
        nextStep: "Choose a smaller CSV file or download the sample file.",
      };
    default:
      return {
        title: "The review could not be completed.",
        message: "The demo upload was interrupted before results were ready.",
        nextStep: "Try the upload again or use the sample CSV.",
      };
  }
}

function makeSimulatedResult(
  fileName: string,
  variant: "success" | "partial" | "rejected",
): UploadResult {
  const transactions = sampleRows.flatMap((row, index) => {
    const [txn_date, description, debit, credit] = row;

    if (!txn_date || !description || (!debit && !credit)) return [];
    if (index === 6) return [];

    const merchant =
      description.split("/").at(-1)?.trim() || "Transaction";

    const category = /market|grocery/i.test(merchant)
      ? "Groceries"
      : /metro|ride/i.test(merchant)
        ? "Transport"
        : /payroll/i.test(merchant)
          ? "Income"
          : "Shopping";

    return [
      {
        txn_date,
        merchant,
        category,
        amount: Number(
          String(credit || debit).replace(/,/g, ""),
        ),
        direction: credit ? ("credit" as const) : ("debit" as const),
      },
    ];
  });

  const accepted =
    variant === "rejected"
      ? []
      : variant === "partial"
        ? transactions.slice(0, 7)
        : transactions;

  const rejectedPreview =
    variant === "partial"
      ? [
          {
            row_number: 14,
            reason: "Amount is missing or could not be read.",
          },
        ]
      : variant === "rejected"
        ? [
            {
              row_number: 2,
              reason: "Date is missing or could not be read.",
            },
            {
              row_number: 3,
              reason: "Amount is missing or could not be read.",
            },
          ]
        : [
            {
              row_number: 14,
              reason: "Amount is missing or could not be read.",
            },
          ];

  return {
    file_name: fileName,
    rows_found: 15,
    rows_accepted: accepted.length,
    rows_rejected: rejectedPreview.length,
    duplicates_removed: variant === "rejected" ? 0 : 1,
    possible_duplicates: 1,
    amounts_filled: accepted.length,
    date_range: {
      start: "2026-01-03",
      end: "2026-01-31",
    },
    total_debit: accepted
      .filter((item) => item.direction === "debit")
      .reduce((sum, item) => sum + item.amount, 0),
    total_credit: accepted
      .filter((item) => item.direction === "credit")
      .reduce((sum, item) => sum + item.amount, 0),
    rejection_reasons:
      variant === "rejected"
        ? [
            {
              reason: "Date or amount could not be read.",
              count: rejectedPreview.length,
            },
          ]
        : [
            {
              reason: "Amount is missing or could not be read.",
              count: 1,
            },
            {
              reason: "Exact duplicate removed.",
              count: 1,
            },
          ],
    accepted_preview: accepted.slice(0, 10),
    rejected_preview: rejectedPreview,
    context: {
      transaction_count: accepted.length,
      top_category: "Shopping",
      possible_recurring_count: 1,
      possible_unusual_count: 0,
    },
  };
}

function useCountUp(value: number) {
  const [count, setCount] = useState(value);

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reduced || value === 0) {
      setCount(value);
      return;
    }

    const started = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / 450);
      setCount(Math.round(value * (1 - (1 - progress) ** 3)));

      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [value]);

  return count;
}

function Stat({
  label,
  value,
  accent,
  delay = 0,
}: {
  label: string;
  value: string | number;
  accent?: "lime" | "teal";
  delay?: number;
}) {
  const numeric = typeof value === "number";
  const count = useCountUp(numeric ? value : 0);

  return (
    <div
      className="up-stat"
      style={{ "--up-delay": `${delay}ms` } as React.CSSProperties}
    >
      <span className="up-stat-label">{label}</span>
      <span className="up-stat-value" data-accent={accent}>
        {numeric ? count.toLocaleString("en-IN") : value}
      </span>
    </div>
  );
}

export function UploadExperience() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<
    "choose" | "uploading" | "results" | "processing"
  >("choose");

  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<UploadError | null>(null);
  const [simulation, setSimulation] = useState<SimulatedState>("none");
  const [dragDepth, setDragDepth] = useState(0);

  const resultVariant = useMemo(() => {
    if (!result) return "success";
    if (result.rows_accepted === 0) return "rejected";

    return result.rows_rejected > 0 ? "partial" : "success";
  }, [result]);

  function reset() {
    setStage("choose");
    setFile(null);
    setResult(null);
    setError(null);
    setProgress(0);
    setSimulation("none");

    if (inputRef.current) inputRef.current.value = "";
  }

  async function processFile(selected: File) {
    setError(null);
    setResult(null);
    setFile(selected);

    if (!selected.name.toLowerCase().endsWith(".csv")) {
      setError(displayError("unsupported"));
      setSimulation("none");
      return;
    }

    if (selected.size > 5 * 1024 * 1024) {
      setError(displayError("large"));
      setSimulation("none");
      return;
    }

    if (selected.size === 0) {
      setError(displayError("empty"));
      setSimulation("none");
      return;
    }

    setStage("uploading");
    setProgress(0);

    try {
      const uploaded = await uploadTransactions(selected, setProgress);
      setResult(uploaded);
      setStage("results");
    } catch {
      setError(displayError("processing-failure"));
      setStage("choose");
    }
  }

  function chooseFile(candidate: File | undefined) {
    if (candidate) void processFile(candidate);
  }

  function runSimulation(value: SimulatedState) {
    setSimulation(value);
    setError(null);

    if (value === "none") return reset();

    if (
      value === "unsupported" ||
      value === "empty" ||
      value === "large" ||
      value === "processing-failure"
    ) {
      setStage("choose");
      setResult(null);
      setFile(null);
      setError(displayError(value));
      return;
    }

    setStage("results");
    setFile(
      new File([demoCsv], "cashronicle-sample.csv", {
        type: "text/csv",
      }),
    );
    setResult(
      makeSimulatedResult(
        "cashronicle-sample.csv",
        value as "success" | "partial" | "rejected",
      ),
    );
  }

  function onDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragDepth(0);
    setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  }

  const canCancel = stage === "uploading";

  return (
    <main className="up-root">
      <header className="up-heading">
        <span className="up-eyebrow">UPLOAD</span>
        <h1 className="up-title">Bring in your statement</h1>
        <p className="up-subtitle">
          We keep only the cleaned fields we need. You stay in control.
        </p>
      </header>

      {stage === "choose" ? (
        <>
          <div
            className="up-dropzone"
            data-dragging={dragging}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragDepth((depth) => depth + 1);
              setDragging(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => {
              event.preventDefault();
              setDragDepth((depth) => {
                const next = Math.max(0, depth - 1);
                if (next === 0) setDragging(false);
                return next;
              });
            }}
            onDrop={onDrop}
          >
            <span className="up-upload-icon" aria-hidden="true">
              <FileUp size={34} strokeWidth={1.7} />
            </span>

            <h2>Choose a statement to review</h2>
            <p>Drop your CSV here or select it from your device.</p>

            <div className="up-drop-actions">
              <PillButton
                type="button"
                onClick={() => inputRef.current?.click()}
              >
                <FileUp size={16} />
                Choose file
              </PillButton>

              <span className="up-muted">.csv only, up to 5 MB</span>
            </div>

            <p>Currently tested with ICICI Bank statements.</p>

            <input
              ref={inputRef}
              className="up-hidden-input"
              type="file"
              accept=".csv,text/csv"
              aria-label="Choose CSV file"
              onChange={(event) =>
                chooseFile(event.target.files?.[0])
              }
            />
          </div>

          {error ? (
            <div className="up-error" role="alert">
              <strong>{error.title}</strong>
              {error.message} {error.nextStep}
            </div>
          ) : null}

          <div className="up-lower-grid">
            <section
              className="up-card"
              aria-labelledby="up-file-handling"
            >
              <h2 className="up-section-title" id="up-file-handling">
                What happens to your file
              </h2>

              <div className="up-privacy-list">
                <div className="up-privacy-row">
                  <span className="up-privacy-icon">
                    <Sparkles size={16} />
                  </span>
                  Cleaned on our server
                </div>

                <div className="up-privacy-row">
                  <span className="up-privacy-icon">
                    <LockKeyhole size={16} />
                  </span>
                  Only summaries go to the AI
                </div>

                <div className="up-privacy-row">
                  <span className="up-privacy-icon">
                    <Check size={16} />
                  </span>
                  Raw descriptions are not kept
                </div>
              </div>

              <p className="up-service-note">
                Review the extracted fields before confirming. You stay in
                control.
              </p>
            </section>

            <section
              className="up-card"
              aria-labelledby="up-sample-csv"
            >
              <h2 className="up-section-title" id="up-sample-csv">
                Prefer a sample?
              </h2>

              <p className="up-sample-copy">
                Download a fictional statement to see how the review looks. It
                includes a repeated row and a row without an amount.
              </p>

              <PillButton
                type="button"
                variant="secondary"
                onClick={downloadSample}
              >
                <ArrowDownToLine size={16} />
                Download sample CSV
              </PillButton>
            </section>
          </div>
        </>
      ) : null}

      {stage === "uploading" && file ? (
        <section className="up-card up-uploading" aria-live="polite">
          <div className="up-file-info">
            <span className="up-file-icon">
              <FileSpreadsheet size={21} />
            </span>

            <div style={{ minWidth: 0 }}>
              <div className="up-file-name">{file.name}</div>
              <div className="up-file-meta">
                {formatBytes(file.size)} · Preparing your review
              </div>
            </div>
          </div>

          <PillButton
            type="button"
            variant="ghost"
            onClick={reset}
            disabled={!canCancel}
            aria-label="Cancel upload"
          >
            <X size={16} />
            Cancel
          </PillButton>

          <div className="up-progress-wrap">
            <div className="up-progress-line">
              <span>Reviewing transaction rows</span>
              <span>{progress}%</span>
            </div>

            <div
              className="up-progress"
              role="progressbar"
              aria-label="Upload progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className="up-progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </section>
      ) : null}

      {stage === "results" && result ? (
        <section
          className="up-results"
          key={`${result.file_name}-${result.rows_accepted}`}
          aria-label="Upload review results"
        >
          {resultVariant === "partial" ? (
            <div className="up-result-banner" data-tone="amber">
              Some rows could not be used. You can continue with the rows we
              could read.
            </div>
          ) : null}

          {resultVariant === "rejected" ? (
            <div className="up-result-banner" data-tone="amber">
              We could not use any rows from this file.
            </div>
          ) : null}

          {resultVariant === "success" ? (
            <div className="up-result-banner">
              Review complete. Check the details before confirming.
            </div>
          ) : null}

          <div className="up-summary-grid">
            <Stat label="Rows found" value={result.rows_found} delay={0} />
            <Stat
              label="Rows used"
              value={result.rows_accepted}
              accent="teal"
              delay={35}
            />
            <Stat
              label="Rows skipped"
              value={result.rows_rejected}
              delay={70}
            />
            <Stat
              label="Exact duplicates removed"
              value={result.duplicates_removed}
              delay={105}
            />
            <Stat
              label="Possible duplicates"
              value={result.possible_duplicates}
              delay={140}
            />
            <Stat
              label="Amounts filled in"
              value={result.amounts_filled}
              delay={175}
            />
            <Stat
              label="Date range"
              value={
                result.date_range.start
                  ? `${formatDate(result.date_range.start)} – ${formatDate(
                      result.date_range.end,
                    )}`
                  : "—"
              }
              delay={210}
            />
            <Stat
              label="Total debit"
              value={formatMoney(result.total_debit)}
              accent="lime"
              delay={245}
            />
            <Stat
              label="Total credit"
              value={formatMoney(result.total_credit)}
              accent="teal"
              delay={280}
            />
          </div>

          <div className="up-results-grid">
            <section className="up-card">
              <h2 className="up-section-title">
                Why some rows were skipped
              </h2>

              {result.rejection_reasons.length ? (
                <ul className="up-reasons">
                  {result.rejection_reasons.map((item) => (
                    <li className="up-reason" key={item.reason}>
                      <span>{item.reason}</span>
                      <span className="up-reason-count">{item.count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="up-empty-reasons">
                  No rows were skipped from this file.
                </p>
              )}
            </section>

            <section className="up-card">
              <h2 className="up-section-title">
                Accepted rows · first 10
              </h2>

              {result.accepted_preview.length ? (
                <div
                  className="up-table-scroll"
                  tabIndex={0}
                  aria-label="Accepted transaction preview; scroll horizontally on small screens"
                >
                  <table className="up-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Merchant</th>
                        <th>Category</th>
                        <th>Amount</th>
                        <th>Direction</th>
                      </tr>
                    </thead>

                    <tbody>
                      {result.accepted_preview.map(
                        (transaction, index) => (
                          <tr
                            key={`${transaction.txn_date}-${transaction.merchant}-${index}`}
                          >
                            <td>
                              {formatDate(transaction.txn_date)}
                            </td>
                            <td>{transaction.merchant}</td>
                            <td>{transaction.category}</td>
                            <td>
                              {formatMoney(transaction.amount)}
                            </td>
                            <td>
                              <span
                                className="up-direction"
                                data-direction={transaction.direction}
                              >
                                {transaction.direction === "credit"
                                  ? "Credit"
                                  : "Debit"}
                              </span>
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="up-empty-reasons">
                  No accepted rows to preview.
                </p>
              )}
            </section>
          </div>

          {result.rejected_preview.length ? (
            <section className="up-card">
              <h2 className="up-section-title">Skipped rows</h2>

              <ul className="up-rejected-list">
                {result.rejected_preview.map((item) => (
                  <li
                    className="up-rejected-row"
                    key={`${item.row_number}-${item.reason}`}
                  >
                    <span className="up-row-number">
                      Row {item.row_number}
                    </span>
                    <span>{item.reason}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className="up-result-actions">
            {resultVariant === "rejected" ? (
              <PillButton
                type="button"
                variant="secondary"
                onClick={downloadSample}
              >
                <ArrowDownToLine size={16} />
                Download sample CSV
              </PillButton>
            ) : (
              <PillButton
                type="button"
                onClick={() => setStage("processing")}
              >
                <Check size={16} />
                Confirm import
              </PillButton>
            )}

            <PillButton
              type="button"
              variant="secondary"
              onClick={reset}
            >
              <RotateCcw size={16} />
              Choose a different file
            </PillButton>
          </div>
        </section>
      ) : null}

      {stage === "processing" ? (
        <section className="up-card up-processing">
          <span className="up-processing-mark">
            <CircleCheck size={28} />
          </span>

          <h2>Processing screen coming next</h2>
          <p>
            Your review is complete. This prototype does not import records
            yet.
          </p>

          <PillButton type="button" onClick={reset}>
            <FileUp size={16} />
            Upload another file
          </PillButton>
        </section>
      ) : null}

          <details className="up-tools">
        <summary>Prototype tools</summary>

        <div className="up-tools-panel">
          <label htmlFor="up-simulation">Simulate state</label>

          <select
            id="up-simulation"
            className="up-select"
            value={simulation}
            onChange={(event) =>
              runSimulation(event.target.value as SimulatedState)
            }
          >
            <option value="none">Choose a state…</option>
            <option value="success">Successful import</option>
            <option value="partial">Partially accepted</option>
            <option value="rejected">Completely rejected</option>
            <option value="unsupported">Unsupported file type</option>
            <option value="empty">Empty file</option>
            <option value="large">File too large</option>
            <option value="processing-failure">
              Processing failure
            </option>
          </select>
        </div>
      </details>

      {error ? (
        <span className="up-sr-only" role="status">
          {error.nextStep}
        </span>
      ) : null}
    </main>
  );
}