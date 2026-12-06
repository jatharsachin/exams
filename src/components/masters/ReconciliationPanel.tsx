// src/components/masters/ReconciliationPanel.tsx
"use client";

/**
 * Fuzzy reconciliation review screen (X2).
 *
 * Load two lists (Excel / CSV), auto-detect the PRN and name columns, run the
 * deterministic matcher and review matches, ambiguous rows and leftovers.
 * Ambiguous candidates can be accepted manually; nothing is written to the
 * database from this screen.
 */

import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  HelpCircle,
  Loader2,
  XCircle,
} from "lucide-react";
import {
  reconcile,
  type MatchPair,
  type MatchRow,
  type ReconcileResult,
} from "@/data/fuzzy-match";

interface LoadedList {
  fileName: string;
  rows: MatchRow[];
  prnColumn?: string;
  nameColumn?: string;
}

async function readList(file: File, side: string): Promise<LoadedList> {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  const headers = raw.length ? Object.keys(raw[0]) : [];
  const prnColumn = headers.find((h) => /prn|seat|roll|registration/i.test(h));
  const nameColumn =
    headers.find((h) => /name|student|विद्यार्थी|नाव/i.test(h)) ??
    headers.find((h) => h !== prnColumn);
  const rows: MatchRow[] = raw
    .map((entry, i) => ({
      id: `${side}-${i + 1}`,
      prn: prnColumn ? String(entry[prnColumn] ?? "") : undefined,
      name: nameColumn ? String(entry[nameColumn] ?? "") : "",
    }))
    .filter((row) => row.name.trim() || row.prn);
  return { fileName: file.name, rows, prnColumn, nameColumn };
}

function ListPicker({
  title,
  list,
  onPick,
}: {
  title: string;
  list: LoadedList | null;
  onPick: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs space-y-1.5">
      <h4 className="text-[11px] font-black text-navy-900">{title}</h4>
      <input
        ref={input}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(file);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-slate-50 flex items-center gap-1"
      >
        <FileSpreadsheet size={12} /> Choose Excel / CSV…
      </button>
      {list && (
        <p className="text-[10px] text-slate-500">
          <strong>{list.fileName}</strong> · {list.rows.length.toLocaleString("en-IN")} rows
          <span className="block text-slate-400 font-mono">
            PRN: {list.prnColumn ?? "—"} · Name: {list.nameColumn ?? "—"}
          </span>
        </p>
      )}
    </div>
  );
}

export default function ReconciliationPanel() {
  const [left, setLeft] = useState<LoadedList | null>(null);
  const [right, setRight] = useState<LoadedList | null>(null);
  const [threshold, setThreshold] = useState(0.82);
  const [result, setResult] = useState<ReconcileResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = async (file: File, side: "left" | "right") => {
    setBusy(true);
    setError(null);
    try {
      const list = await readList(file, side);
      if (side === "left") setLeft(list);
      else setRight(list);
      setResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const run = () => {
    if (!left || !right) return;
    setResult(reconcile(left.rows, right.rows, { threshold }));
  };

  const accept = (leftId: string, rightId: string) => {
    setResult((prev) => {
      if (!prev) return prev;
      const ambiguous = prev.ambiguous.find((a) => a.left.id === leftId);
      const candidate = ambiguous?.candidates.find((c) => c.right.id === rightId);
      if (!ambiguous || !candidate) return prev;
      const pair: MatchPair = {
        left: ambiguous.left,
        right: candidate.right,
        score: candidate.score,
        method: candidate.method,
      };
      return {
        ...prev,
        matched: [...prev.matched, pair],
        ambiguous: prev.ambiguous.filter((a) => a.left.id !== leftId),
        unmatchedRight: prev.unmatchedRight.filter((r) => r.id !== rightId),
      };
    });
  };

  const summary = useMemo(() => {
    if (!result) return null;
    return [
      { key: "matched", label: "Matched", value: result.matched.length, color: "text-green-700 bg-green-50 border-green-200", icon: CheckCircle2 },
      { key: "ambiguous", label: "Needs review", value: result.ambiguous.length, color: "text-amber-700 bg-amber-50 border-amber-200", icon: HelpCircle },
      { key: "left", label: "Only in first list", value: result.unmatchedLeft.length, color: "text-red-700 bg-red-50 border-red-200", icon: XCircle },
      { key: "right", label: "Only in second list", value: result.unmatchedRight.length, color: "text-red-700 bg-red-50 border-red-200", icon: XCircle },
    ];
  }, [result]);

  const reportText = () => {
    if (!result) return "";
    const lines = [
      "SPPU EMS reconciliation report",
      `First list: ${left?.fileName} (${left?.rows.length} rows)`,
      `Second list: ${right?.fileName} (${right?.rows.length} rows)`,
      `Threshold: ${threshold}`,
      `Matched: ${result.matched.length} · ambiguous: ${result.ambiguous.length} · unmatched: ${result.unmatchedLeft.length}/${result.unmatchedRight.length}`,
      "",
    ];
    for (const pair of result.matched) {
      lines.push(`MATCH ${pair.method} ${pair.score.toFixed(2)} · ${pair.left.name} ↔ ${pair.right.name}`);
    }
    for (const amb of result.ambiguous) {
      lines.push(
        `REVIEW ${amb.left.name} → ${amb.candidates.map((c) => `${c.right.name} (${c.score.toFixed(2)})`).join(" | ")}`
      );
    }
    for (const row of result.unmatchedLeft) lines.push(`MISSING IN SECOND: ${row.prn ?? ""} ${row.name}`);
    for (const row of result.unmatchedRight) lines.push(`MISSING IN FIRST: ${row.prn ?? ""} ${row.name}`);
    return lines.join("\n");
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-black text-navy-900 flex items-center gap-1.5">
          <ArrowLeftRight size={15} className="text-brand-700" /> Reconciliation
        </h3>
        <p className="text-[10px] text-slate-500">
          Fuzzy PRN / name matching between inward, namelist and summary lists.
          Ambiguous rows are never guessed.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 flex items-center gap-1.5">
          <AlertTriangle size={13} /> {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ListPicker title="First list (e.g. inward register)" list={left} onPick={(file) => void load(file, "left")} />
        <ListPicker title="Second list (e.g. SPPU namelist)" list={right} onPick={(file) => void load(file, "right")} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
          Match threshold
          <input
            type="number"
            min={0.5}
            max={1}
            step={0.01}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-20 px-2 py-1 rounded-lg border border-slate-200 text-xs font-normal"
          />
        </label>
        <button
          type="button"
          disabled={!left || !right || busy}
          onClick={run}
          className="px-3 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-bold disabled:opacity-40 flex items-center gap-1.5"
        >
          {busy ? <Loader2 size={13} className="animate-spin" /> : <ArrowLeftRight size={13} />}
          Reconcile
        </button>
        {result && (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(reportText());
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 flex items-center gap-1"
          >
            <Copy size={11} /> {copied ? "Copied" : "Copy report"}
          </button>
        )}
      </div>

      {result && summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {summary.map((card) => (
            <div key={card.key} className={`rounded-xl border p-2.5 ${card.color}`}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase">{card.label}</span>
                <card.icon size={13} />
              </div>
              <p className="text-xl font-black leading-tight">{card.value.toLocaleString("en-IN")}</p>
            </div>
          ))}
        </div>
      )}

      {result && result.ambiguous.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-2">
          <h4 className="text-[11px] font-black text-amber-900">
            Needs review ({result.ambiguous.length}) — accept the right candidate
          </h4>
          <div className="max-h-64 overflow-y-auto space-y-2">
            {result.ambiguous.map((amb) => (
              <div key={amb.left.id} className="rounded-lg bg-white border border-amber-100 p-2">
                <p className="text-[11px] font-bold text-navy-900">
                  {amb.left.name} <span className="font-mono text-slate-400">{amb.left.prn}</span>
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {amb.candidates.slice(0, 4).map((candidate) => (
                    <button
                      key={candidate.right.id}
                      type="button"
                      onClick={() => accept(amb.left.id, candidate.right.id)}
                      className="px-2 py-1 rounded border border-slate-200 text-[10px] hover:border-brand-300 hover:bg-brand-50"
                    >
                      {candidate.right.name}
                      <span className="ml-1 font-mono text-slate-400">
                        {candidate.score.toFixed(2)} · {candidate.method}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result && result.matched.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 text-[11px] font-black text-navy-900">
            Matched ({result.matched.length})
          </div>
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-left text-[10px]">
              <thead className="text-slate-400 sticky top-0 bg-white">
                <tr>
                  <th className="px-3 py-1">First</th>
                  <th className="px-3 py-1">Second</th>
                  <th className="px-3 py-1">Score</th>
                  <th className="px-3 py-1">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {result.matched.map((pair, i) => (
                  <tr key={`${pair.left.id}-${pair.right.id}-${i}`}>
                    <td className="px-3 py-1 text-slate-700">{pair.left.name}</td>
                    <td className="px-3 py-1 text-slate-700">{pair.right.name}</td>
                    <td className="px-3 py-1 font-mono">{pair.score.toFixed(2)}</td>
                    <td className="px-3 py-1 text-slate-400">{pair.method}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
