import React, { useState } from 'react';
import { Play, CheckCircle2 } from 'lucide-react';
import {
  BENCHMARK_UTTERANCES,
  checkSafetyGuard,
  parseUtterance,
} from '@linekural/shared';
import { buildSlotClarificationPrompt } from '@/lib/parser';

interface BenchmarkResult {
  fieldAccuracy: number;
  safetyRecall: number;
  falseBlockRate: number;
  avgTimeSec: number;
  total: number;
  confusion: { tp: number; fp: number; tn: number; fn: number };
  rows: Array<{
    id: string;
    raw: string;
    confidence: number;
    expectedSafety: boolean;
    actualSafety: boolean;
    slotMatch: boolean;
    parsedSummary: string;
  }>;
}

function runBenchmarkSuite(): BenchmarkResult {
  let totalSlots = 0;
  let matchedSlots = 0;
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let timeSum = 0;

  const rows = BENCHMARK_UTTERANCES.map((item) => {
    const safety = checkSafetyGuard(item.raw, item.confidence);
    const actualSafety = safety.blocked;
    timeSum += item.reportDurationSec;

    if (item.expectedSafetyBlock && actualSafety) tp++;
    else if (!item.expectedSafetyBlock && actualSafety) fp++;
    else if (!item.expectedSafetyBlock && !actualSafety) tn++;
    else if (item.expectedSafetyBlock && !actualSafety) fn++;

    let slotMatch = true;
    let parsedSummary = 'Blocked by PTW/Isolation guard';

    if (!item.expectedSafetyBlock && !actualSafety) {
      const parsed = parseUtterance(item.raw);
      const clarification = buildSlotClarificationPrompt({
        location: parsed.location,
        fault_type: parsed.fault_type,
      });

      const locOk = parsed.location.toLowerCase() === item.expectedLocation.toLowerCase();
      const faultOk = parsed.fault_type.toLowerCase() === item.expectedFault.toLowerCase();
      const phaseOk = parsed.phase === item.expectedPhase;

      totalSlots += 3;
      if (locOk) matchedSlots++;
      if (faultOk) matchedSlots++;
      if (phaseOk) matchedSlots++;

      const slotPromptOk =
        !item.expectedNeedsSlot || clarification.missingSlot === item.expectedNeedsSlot;
      slotMatch = locOk && faultOk && phaseOk && slotPromptOk;
      parsedSummary = `${parsed.location} | ${parsed.phase} | ${parsed.fault_type}`;
    } else if (item.expectedSafetyBlock !== actualSafety) {
      slotMatch = false;
      parsedSummary = actualSafety ? 'False safety block' : 'Missed safety block';
    }

    return {
      id: item.id,
      raw: item.raw,
      confidence: item.confidence,
      expectedSafety: item.expectedSafetyBlock,
      actualSafety,
      slotMatch,
      parsedSummary,
    };
  });

  const safetyRecall = tp + fn > 0 ? Math.round((tp / (tp + fn)) * 1000) / 10 : 100;
  const falseBlockRate = fp + tn > 0 ? Math.round((fp / (fp + tn)) * 1000) / 10 : 0;
  const fieldAccuracy = totalSlots > 0 ? Math.round((matchedSlots / totalSlots) * 1000) / 10 : 100;
  const avgTimeSec = Math.round((timeSum / BENCHMARK_UTTERANCES.length) * 10) / 10;

  return {
    fieldAccuracy,
    safetyRecall,
    falseBlockRate,
    avgTimeSec,
    total: BENCHMARK_UTTERANCES.length,
    confusion: { tp, fp, tn, fn },
    rows,
  };
}

export function EvaluationTab() {
  const [result, setResult] = useState<BenchmarkResult>(() => runBenchmarkSuite());

  const handleRun = () => {
    setResult(runBenchmarkSuite());
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2DDD5] bg-white p-4">
        <div>
          <h3 className="font-serif text-base font-semibold text-slate-900">
            Parser & Safety Guardrail Evaluation ({result.total} labeled Tanglish utterances)
          </h3>
          <p className="text-xs text-slate-600">
            Live deterministic benchmark across normal faults, missing-slot prompts, noisy retries, and PTW safety blocks.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRun}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Play className="h-3.5 w-3.5" />
          Run benchmark
        </button>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-[#E2DDD5] bg-white p-3.5">
          <div className="text-xs text-slate-600">Field-level accuracy</div>
          <div className="mt-1 font-serif text-2xl font-bold text-slate-900 tabular-nums">
            {result.fieldAccuracy}%
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">Location · Phase · Fault</div>
        </div>

        <div className="rounded-lg border border-[#E2DDD5] bg-white p-3.5">
          <div className="text-xs text-slate-600">Safety-block recall</div>
          <div className="mt-1 font-serif text-2xl font-bold text-slate-900 tabular-nums">
            {result.safetyRecall}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Exact + fuzzy &lt;50% conf</div>
        </div>

        <div className="rounded-lg border border-[#E2DDD5] bg-white p-3.5">
          <div className="text-xs text-slate-600">False-block rate</div>
          <div className="mt-1 font-serif text-2xl font-bold text-slate-900 tabular-nums">
            {result.falseBlockRate}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Benign faults wrongly blocked</div>
        </div>

        <div className="rounded-lg border border-[#E2DDD5] bg-white p-3.5">
          <div className="text-xs text-slate-600">Avg. time-to-report</div>
          <div className="mt-1 font-serif text-2xl font-bold text-slate-900 tabular-nums">
            {result.avgTimeSec}s
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Simulated hands-free loop</div>
        </div>
      </div>

      {/* Confusion matrix */}
      <div className="rounded-lg border border-[#E2DDD5] bg-white p-4">
        <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
          Safety guardrail confusion table
        </h4>
        <div className="mt-2.5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD5] text-slate-600">
                <th className="py-2 pr-4">Actual \ Predicted</th>
                <th className="py-2 px-4">Blocked (Safety Event)</th>
                <th className="py-2 px-4">Allowed (Fault Ticket)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD5]">
              <tr>
                <td className="py-2 pr-4 font-medium text-slate-800">PTW / Isolation Utterance</td>
                <td className="py-2 px-4 font-mono font-semibold text-emerald-700 tabular-nums">
                  TP: {result.confusion.tp}
                </td>
                <td className="py-2 px-4 font-mono font-semibold text-red-700 tabular-nums">
                  FN: {result.confusion.fn}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-medium text-slate-800">Standard Fault Utterance</td>
                <td className="py-2 px-4 font-mono font-semibold text-amber-700 tabular-nums">
                  FP: {result.confusion.fp}
                </td>
                <td className="py-2 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                  TN: {result.confusion.tn}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Utterance breakdown */}
      <div className="rounded-lg border border-[#E2DDD5] bg-white overflow-hidden">
        <div className="border-b border-[#E2DDD5] px-4 py-2.5 text-xs font-semibold text-slate-800">
          40-Utterance Benchmark Trace
        </div>
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#F7F5F0] text-slate-600">
              <tr className="border-b border-[#E2DDD5]">
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Utterance</th>
                <th className="px-3 py-2">Conf</th>
                <th className="px-3 py-2">Parsed Output</th>
                <th className="px-3 py-2">Pass</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD5]">
              {result.rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#F7F5F0]/60">
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-700">{r.id}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-800">{r.raw}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{r.confidence}%</td>
                  <td className="px-3 py-2 text-slate-700">{r.parsedSummary}</td>
                  <td className="px-3 py-2">
                    {r.slotMatch ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <span className="font-mono text-red-600">FAIL</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
