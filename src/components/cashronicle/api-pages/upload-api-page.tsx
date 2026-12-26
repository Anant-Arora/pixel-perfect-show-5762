import { useRef, useState } from "react";
import type { CSSProperties, DragEvent } from "react";
import { BarChart3, LoaderCircle, TrendingUp, UploadCloud } from "lucide-react";
import { apiUploadCsv } from "@/lib/api";
import type { UploadResponse } from "@/lib/api-types";
import "./api-pages.css";
import "@/components/cashronicle/upload/upload.css";
import { UploadProgress } from "@/components/cashronicle/upload/upload-progress";
import {
  HowItWorksCard,
  RecentUploadsCard,
  TipsCard,
  type RecentUpload,
} from "@/components/cashronicle/upload/info-cards";

// Client-side limit for friendly feedback. Set it to match what your backend accepts.
const MAX_MB = 5;

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function CsvIcon() {
  return (
    <svg width="64" height="72" viewBox="0 0 64 72" fill="none" aria-hidden>
      <defs>
        <linearGradient id="up-csv-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E8E21A" />
          <stop offset="1" stopColor="#27B59A" />
        </linearGradient>
      </defs>
      <path
        d="M12 4h26l16 16v44a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z"
        fill="#0F141A"
        stroke="url(#up-csv-g)"
        strokeWidth="3"
      />
      <path d="M38 4v16h16" stroke="url(#up-csv-g)" strokeWidth="3" />
      <rect x="4" y="34" width="46" height="22" rx="5" fill="url(#up-csv-g)" />
      <text
        x="27"
        y="50"
        textAnchor="middle"
        fontSize="14"
        fontWeight="800"
        fill="#0B1410"
        fontFamily="system-ui, sans-serif"
      >
        CSV
      </text>
    </svg>
  );
}

export function UploadApiPage() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResponse | null>(null);
  const [done, setDone] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [recent, setRecent] = useState<RecentUpload[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  function openPicker() {
    if (!uploading) inputRef.current?.click();
  }

  function choose(picked: File | null) {
    if (uploading) return;
    setResult(null);
    setDone(false);
    if (!picked) return;
    if (!picked.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setError("Please choose a file with a .csv extension.");
      return;
    }
    if (picked.size === 0) {
      setFile(null);
      setError("That file is empty. Please choose a statement that has transactions.");
      return;
    }
    if (picked.size > MAX_MB * 1024 * 1024) {
      setFile(null);
      setError(
        `That file is larger than ${MAX_MB} MB. Please export a shorter date range and try again.`,
      );
      return;
    }
    setError(null);
    setFile(picked);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0] ?? null);
  }

  function onDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (!uploading) setDragging(true);
  }

  function onDragLeave(event: DragEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
  }

  async function onUpload(event: React.FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Choose a CSV file first.");
      return;
    }
    const uploadedName = file.name;

    setUploading(true);
    setDone(false);
    setError(null);
    setResult(null);

    try {
      const response = await apiUploadCsv(file);
      setResult(response);
      setDone(true);
      const when = new Date().toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
      setRecent((previous) => [{ name: uploadedName, when }, ...previous].slice(0, 5));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Upload failed. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="cr-content api-stack up-wide">
      <div className="up-root">
        <div className="up-glow" aria-hidden />

        <div className="up-stage">
          <div className="up-layout">
            <section
              className="up-drop"
              data-drag={dragging}
              data-idle={!dragging && !uploading}
              onDragEnter={onDragOver}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
            >
              <span className="up-chip up-chip-a" style={{ "--d": "0s" } as CSSProperties}>
                <TrendingUp size={18} />
              </span>
              <span className="up-chip up-chip-b" style={{ "--d": "1.4s" } as CSSProperties}>
                <BarChart3 size={18} />
              </span>

              <h2>Upload statement</h2>
              <p className="up-sub">
                Upload a bank-statement CSV. Processing runs on the server; raw file contents are
                not shown here.
              </p>
              <span className="up-label">CSV file</span>

              <div
                className="up-zone"
                role="button"
                tabIndex={0}
                aria-label="Choose a CSV file or drop it here"
                onClick={openPicker}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openPicker();
                  }
                }}
              >
                <UploadCloud size={54} className="up-cloud" aria-hidden />
                <b>{dragging ? "Release to add your file" : "Drag and drop CSV"}</b>
                <span>or click to browse · .csv up to {MAX_MB} MB</span>
              </div>

              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                hidden
                onChange={(event) => {
                  choose(event.target.files?.[0] ?? null);
                  event.target.value = "";
                }}
              />
            </section>

            <section className="up-ready up-rise" style={{ "--i": 1 } as CSSProperties}>
              <div
                key={file ? `${file.name}-${file.size}` : "none"}
                className="up-file"
                data-empty={!file}
              >
                <CsvIcon />
                <div>
                  <h3>{file ? "File selected" : "No file yet"}</h3>
                  <p className="up-file-name">{file ? file.name : "Choose a statement to begin"}</p>
                  <p>{file ? formatSize(file.size) : `.csv only, up to ${MAX_MB} MB`}</p>
                  {file ? (
                    <button
                      type="button"
                      className="up-link"
                      onClick={openPicker}
                      disabled={uploading}
                    >
                      Change file
                    </button>
                  ) : null}
                </div>
              </div>

              <form className="up-action" onSubmit={(event) => void onUpload(event)}>
                <UploadProgress active={uploading} done={done} />
                {!uploading && !done ? (
                  <p className="up-hint">
                    {file ? "Ready when you are." : "Choose a file to enable the upload."}
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="up-btn"
                  disabled={uploading || !file}
                  aria-busy={uploading}
                >
                  {uploading ? (
                    <>
                      <LoaderCircle size={16} className="inline animate-spin" aria-hidden />{" "}
                      Processing…
                    </>
                  ) : (
                    "Upload & process"
                  )}
                </button>
                {error ? (
                  <p className="up-error" role="alert">
                    {error}
                  </p>
                ) : null}
              </form>
            </section>

            <HowItWorksCard />
            <TipsCard />
            <RecentUploadsCard items={recent} />
          </div>
        </div>

        {result ? (
          <section
            className="api-card up-rise"
            style={{ "--i": 0, maxWidth: 1300, width: "100%", margin: "0 auto" } as CSSProperties}
          >
            <div className="api-status" data-tone="success" role="status">
              <strong>Status: {result.processing_status}</strong>
              <dl className="api-kv">
                <dt>Rows found</dt>
                <dd>{result.rows_found}</dd>
                <dt>Rows accepted</dt>
                <dd>{result.rows_accepted}</dd>
                <dt>Rows rejected</dt>
                <dd>{result.rows_rejected}</dd>
                <dt>Period</dt>
                <dd>
                  {result.period_start ?? "—"} → {result.period_end ?? "—"} (
                  {result.months_available} month{result.months_available === 1 ? "" : "s"})
                </dd>
                <dt>Upload ID</dt>
                <dd>{result.upload_id}</dd>
                <dt>Summary ID</dt>
                <dd>{result.summary_id}</dd>
              </dl>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
