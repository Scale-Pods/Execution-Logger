import { useRef, useState } from "react";
import { Upload, Workflow, Loader2, AlertTriangle } from "lucide-react";
import { parseExecutions } from "@/lib/n8n-parser";
import { SAMPLE_LOG_RAW } from "@/lib/sample-log";
import type { N8nExecution } from "@/lib/n8n-types";

export function JsonInput({
  onLoad,
}: {
  onLoad: (execs: N8nExecution[]) => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = (raw: string) => {
    setError(null);
    setLoading(true);
    // Defer parse to next frame so the loading state can paint before a big
    // synchronous JSON.parse blocks the main thread.
    requestAnimationFrame(() => {
      try {
        const bytes = raw.length;
        if (bytes > 40_000_000) {
          setWarning(
            `Large payload (${(bytes / 1024 / 1024).toFixed(0)} MB) — parsing may take a moment.`,
          );
        }
        const execs = parseExecutions(raw);
        setError(null);
        onLoad(execs);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Invalid JSON.");
      } finally {
        setLoading(false);
      }
    });
  };

  const onFile = (file?: File) => {
    if (!file) return;
    if (file.size > 120_000_000) {
      setError(
        `File is ${(file.size / 1024 / 1024).toFixed(0)} MB, which exceeds the 120 MB safe limit.`,
      );
      return;
    }
    setLoading(true);
    const reader = new FileReader();
    reader.onload = () => load(String(reader.result));
    reader.onerror = () => {
      setError("Could not read that file.");
      setLoading(false);
    };
    reader.readAsText(file);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 px-6 py-12">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary">
          <Workflow className="h-6 w-6 text-primary-foreground" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            n8n Execution Visualizer
          </h1>
          <p className="text-sm text-muted-foreground">
            Paste or upload an execution log to replay it visually.
          </p>
        </div>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste your n8n execution log JSON here…"
        className="n8n-scroll h-64 w-full resize-none rounded-lg border border-input bg-card p-4 font-mono text-xs text-foreground outline-none focus:border-ring"
        spellCheck={false}
      />

      {error && (
        <p className="w-full rounded-md border border-error/40 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}

      {warning && !error && (
        <p className="flex w-full items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-400">
          <AlertTriangle className="h-4 w-4" /> {warning}
        </p>
      )}

      <div className="flex w-full flex-wrap items-center justify-center gap-3">
        <button
          onClick={() => load(text)}
          disabled={!text.trim() || loading}
          className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Parsing…
            </span>
          ) : (
            "Visualize"
          )}
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-2 rounded-md border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground hover:bg-accent"
        >
          <Upload className="h-4 w-4" /> Upload .json
        </button>
        <button
          onClick={() => load(SAMPLE_LOG_RAW)}
          className="rounded-md px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground"
        >
          Try sample
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}