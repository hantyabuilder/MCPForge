import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Terminal,
  ArrowUp,
  Square,
  Check,
  FileCode2,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Trash2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { AGENT_PIPELINE } from '../data/presets';
import type {
  AgentKey,
  BuilderCommandResponse,
  BuilderCommandTarget,
  BuilderCommandTurn,
  BuilderConfigUpdates,
  McpBuildConfig,
  PipelineOutputs,
  ProjectFile,
} from '../types';
import { getActiveProjectFiles } from '../utils/exportProject';
import { MarkdownView } from './MarkdownView';

interface AgentCommandConsoleProps {
  config: McpBuildConfig;
  outputs: PipelineOutputs;
  codeVersion: 'hardened' | 'initial';
  isPipelineRunning: boolean;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  onApplyFilePatches: (files: ProjectFile[]) => void;
  onApplyConfigUpdates: (updates: BuilderConfigUpdates) => void;
  onOpenCodeFile: (path: string) => void;
  onSelectAgentTab: (key: AgentKey) => void;
  onRerunPipeline: () => void;
}

const CONSOLE_STORAGE_KEY = 'mcpforge_builder_console_v1';

const TARGET_OPTIONS: Array<{ id: BuilderCommandTarget; label: string }> = [
  { id: 'auto', label: '@otomatis' },
  { id: 'architect', label: '@arsitek' },
  { id: 'schema', label: '@skema' },
  { id: 'engineer', label: '@kode' },
  { id: 'security', label: '@keamanan' },
  { id: 'integration', label: '@integrasi' },
];

const QUICK_COMMANDS: Array<{ target: BuilderCommandTarget; label: string; prompt: string }> = [
  {
    target: 'security',
    label: 'Perketat keamanan & rate limit',
    prompt: 'Audit ulang kode saat ini lalu tambahkan proteksi timeout, sanitasi error agar token tidak bocor, dan env gate ALLOW_DESTRUCTIVE_OPS.',
  },
  {
    target: 'engineer',
    label: 'Tambah tool baru',
    prompt: 'Tambahkan tool health_check untuk memverifikasi konektivitas API/layanan beserta skema validasinya di file proyek.',
  },
  {
    target: 'architect',
    label: 'Ubah ke Streamable HTTP',
    prompt: 'Siapkan perubahan konfigurasi builder agar server ini menggunakan transport Streamable HTTP / SSE dengan Bearer auth.',
  },
  {
    target: 'integration',
    label: 'Panduan debug Inspector',
    prompt: 'Jelaskan langkah cepat menguji tool di @modelcontextprotocol/inspector dan kesalahan umum saat konek dari Claude Desktop.',
  },
];

function agentShortLabel(key: AgentKey): string {
  const found = AGENT_PIPELINE.find((a) => a.key === key);
  return found ? `Agen ${found.id} (${found.shortTitle})` : key;
}

function loadTurns(): BuilderCommandTurn[] {
  try {
    const raw = window.localStorage.getItem(CONSOLE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BuilderCommandTurn[];
    return Array.isArray(parsed) ? parsed.slice(-20) : [];
  } catch {
    return [];
  }
}

export function AgentCommandConsole({
  config,
  outputs,
  codeVersion,
  isPipelineRunning,
  inputRef,
  onApplyFilePatches,
  onApplyConfigUpdates,
  onOpenCodeFile,
  onSelectAgentTab,
  onRerunPipeline,
}: AgentCommandConsoleProps) {
  const [turns, setTurns] = useState<BuilderCommandTurn[]>(() =>
    typeof window !== 'undefined' ? loadTurns() : [],
  );
  const [target, setTarget] = useState<BuilderCommandTarget>('auto');
  const [prompt, setPrompt] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [autoApply, setAutoApply] = useState(true);
  const [isLogOpen, setIsLogOpen] = useState(true);

  const abortRef = useRef<AbortController | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CONSOLE_STORAGE_KEY, JSON.stringify(turns.slice(-20)));
    } catch {
      // ignore storage quota errors
    }
  }, [turns]);

  useEffect(() => {
    if (turns.length > 0 && isLogOpen) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [turns.length, isLogOpen]);

  const currentFiles = useMemo(
    () => getActiveProjectFiles(outputs, codeVersion),
    [outputs, codeVersion],
  );

  const completedAgents = useMemo(() => {
    const list: string[] = [];
    if (outputs.architect) list.push('Agen 1 (Arsitek)');
    if (outputs.schema) list.push('Agen 2 (Skema)');
    if (outputs.engineer) list.push('Agen 3 (Kode)');
    if (outputs.security) list.push('Agen 4 (Keamanan)');
    if (outputs.integration) list.push('Agen 5 (Integrasi)');
    return list;
  }, [outputs]);

  const hasConfigUpdates = (updates?: BuilderConfigUpdates | null) => {
    if (!updates) return false;
    return Boolean(
      updates.serverName ||
        updates.sdkLanguage ||
        updates.transport ||
        updates.appendApiSpec,
    );
  };

  const executeCommand = async (rawPrompt: string, forcedTarget?: BuilderCommandTarget) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || isRunning) return;

    const chosenTarget = forcedTarget ?? target;
    const turnId = `cmd-${Date.now()}`;
    const newTurn: BuilderCommandTurn = {
      id: turnId,
      target: chosenTarget,
      prompt: trimmed,
    };

    const history = turns
      .filter((t) => t.response)
      .slice(-6)
      .map((t) => ({
        prompt: t.prompt,
        reply: t.response!.replyMarkdown,
        handledBy: t.response!.handledBy,
      }));

    setTurns((prev) => [...prev, newTurn]);
    setPrompt('');
    setIsLogOpen(true);
    setIsRunning(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const startedAt = Date.now();

    try {
      const res = await fetch('/api/builder-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: trimmed,
          target: chosenTarget,
          history,
          config,
          completedAgents,
          toolsSummary: outputs.architect?.tools?.map((t) => ({
            name: t.name,
            accessLevel: t.accessLevel,
            description: t.description,
          })),
          resourcesSummary: outputs.architect?.resources?.map((r) => r.uriTemplate),
          securitySummary: outputs.security?.summary,
          overallRiskLevel: outputs.security?.overallRiskLevel,
          currentFiles,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        output?: BuilderCommandResponse;
        error?: string;
      };

      if (!res.ok || !data.output) {
        throw new Error(data.error || `Gagal memproses perintah (HTTP ${res.status}).`);
      }

      const output = data.output;
      const durationMs = Date.now() - startedAt;
      const shouldAutoApplyFiles = autoApply && output.filePatches.length > 0;

      if (shouldAutoApplyFiles) {
        onApplyFilePatches(output.filePatches);
      }

      onSelectAgentTab(output.handledBy);

      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? {
                ...t,
                response: output,
                durationMs,
                appliedFiles: shouldAutoApplyFiles,
                appliedConfig: false,
              }
            : t,
        ),
      );
    } catch (err) {
      if (controller.signal.aborted) {
        setTurns((prev) =>
          prev.map((t) =>
            t.id === turnId ? { ...t, error: 'Perintah dibatalkan.' } : t,
          ),
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Terjadi kesalahan koneksi.';
        setTurns((prev) =>
          prev.map((t) => (t.id === turnId ? { ...t, error: msg } : t)),
        );
      }
    } finally {
      setIsRunning(false);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleApplyFilesForTurn = (turn: BuilderCommandTurn) => {
    if (!turn.response?.filePatches.length) return;
    onApplyFilePatches(turn.response.filePatches);
    setTurns((prev) =>
      prev.map((t) => (t.id === turn.id ? { ...t, appliedFiles: true } : t)),
    );
  };

  const handleApplyConfigForTurn = (turn: BuilderCommandTurn) => {
    if (!turn.response?.configUpdates) return;
    onApplyConfigUpdates(turn.response.configUpdates);
    setTurns((prev) =>
      prev.map((t) => (t.id === turn.id ? { ...t, appliedConfig: true } : t)),
    );
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsRunning(false);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setIsRunning(false);
    setTurns([]);
    try {
      window.localStorage.removeItem(CONSOLE_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <section
      aria-label="Konsol Perintah & Revisi Multi-Agent"
      className="overflow-hidden rounded-xl border border-[#222D3D] bg-[#111720]"
    >
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] bg-[#0E131B] px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Terminal className="h-4 w-4 text-cyan-400 shrink-0" />
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
            <h2 className="text-[13px] font-semibold text-[#E6EDF3] whitespace-nowrap">
              Konsol Komando Agen AI
            </h2>
            <span className="text-[11.5px] text-[#75879E] truncate">
              Instruksikan agen untuk mengubah kode, menambah tool, audit keamanan, atau ganti konfigurasi
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#9FB0C4] select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => setAutoApply(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-[#314156] bg-[#0B0F14] accent-cyan-500"
            />
            <span>Terapkan patch otomatis</span>
          </label>
          {turns.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setIsLogOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-[#273446] px-2 py-1 text-[11px] text-[#9FB0C4] hover:text-[#E6EDF3] whitespace-nowrap"
              >
                {isLogOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>Log ({turns.length})</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                title="Bersihkan log perintah"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#273446] text-[#8B9BB0] hover:text-[#E6EDF3]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="p-4">
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          {TARGET_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTarget(opt.id)}
              className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                target === opt.id
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                  : 'border-[#222D3D] bg-[#0B0F14] text-[#8B9BB0] hover:border-[#34465E] hover:text-[#DCE6F0]'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <span className="ml-auto hidden font-mono text-[11px] text-[#64748B] sm:inline">
            {currentFiles.length} file aktif dalam konteks
          </span>
        </div>

        <div className="flex items-end gap-2">
          <div className="relative flex-1">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-2.5 font-mono text-[13px] font-semibold text-cyan-400"
            >
              &gt;
            </span>
            <textarea
              ref={inputRef}
              rows={2}
              value={prompt}
              disabled={isRunning}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void executeCommand(prompt);
                }
              }}
              placeholder="Contoh: Tambahkan tool list_webhooks di src/index.ts dengan validasi Zod, atau perketat proteksi SSRF..."
              className="w-full resize-none rounded-lg border border-[#273446] bg-[#0B0F14] py-2 pl-7 pr-3 font-mono text-[12.5px] leading-relaxed text-[#E6EDF3] placeholder-[#52637A] focus:border-cyan-400/70 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-60"
            />
          </div>

          {isRunning ? (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 whitespace-nowrap"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Hentikan</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!prompt.trim()}
              onClick={() => void executeCommand(prompt)}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-cyan-500 px-4 text-xs font-semibold text-[#06121A] transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-[#1E2736] disabled:text-[#64748B] whitespace-nowrap"
            >
              <ArrowUp className="h-4 w-4" />
              <span>Eksekusi</span>
            </button>
          )}
        </div>

        {/* Quick commands */}
        {turns.length === 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd.label}
                type="button"
                disabled={isRunning}
                onClick={() => {
                  setTarget(cmd.target);
                  void executeCommand(cmd.prompt, cmd.target);
                }}
                className="rounded-md border border-[#1E2736] bg-[#0D1219] px-2.5 py-1 text-[11px] text-[#9FB0C4] transition-colors hover:border-cyan-500/40 hover:text-cyan-200 disabled:opacity-50 whitespace-nowrap"
              >
                {cmd.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Execution Log (inline inside workspace, no chat bubbles) */}
      {turns.length > 0 && isLogOpen && (
        <div className="max-h-[380px] overflow-y-auto border-t border-[#1E2736] bg-[#0B0F14] divide-y divide-[#1A2230]">
          {turns.map((turn) => (
            <div key={turn.id} className="px-4 py-3.5 space-y-2.5">
              {/* Command line */}
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-mono text-[12px] text-[#E6EDF3]">
                  <span className="mr-2 font-semibold text-cyan-400">&gt;</span>
                  <span>{turn.prompt}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#75879E] shrink-0">
                  <span>{turn.response ? agentShortLabel(turn.response.handledBy) : turn.target === 'auto' ? '@otomatis' : `@${turn.target}`}</span>
                  {typeof turn.durationMs === 'number' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{(turn.durationMs / 1000).toFixed(1)} dtk</span>
                    </>
                  )}
                </div>
              </div>

              {/* Pending */}
              {!turn.response && !turn.error && (
                <div className="inline-flex items-center gap-2 text-xs text-cyan-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Agen sedang menganalisis proyek &amp; menyusun respons/patch...</span>
                </div>
              )}

              {/* Error */}
              {turn.error && (
                <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {turn.error}
                </div>
              )}

              {/* Structured Engineering Response */}
              {turn.response && (
                <div className="space-y-2.5 pl-4">
                  <div className="text-[12.5px] font-semibold text-emerald-300">
                    {turn.response.summaryTitle}
                  </div>

                  <div className="text-[12.5px]">
                    <MarkdownView content={turn.response.replyMarkdown} />
                  </div>

                  {/* Patched / created files */}
                  {turn.response.filePatches.length > 0 && (
                    <div className="rounded-lg border border-[#222D3D] bg-[#111720] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#E6EDF3]">
                          <FileCode2 className="h-3.5 w-3.5 text-cyan-400" />
                          <span>
                            {turn.response.filePatches.length} file proyek diperbarui
                          </span>
                        </div>
                        {turn.appliedFiles ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-emerald-300">
                            <Check className="h-3.5 w-3.5" />
                            Diterapkan ke Code Explorer
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleApplyFilesForTurn(turn)}
                            className="rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-[#051811] hover:bg-emerald-400 whitespace-nowrap"
                          >
                            Terapkan ke Proyek
                          </button>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {turn.response.filePatches.map((fp) => (
                          <button
                            key={fp.path}
                            type="button"
                            onClick={() => {
                              if (!turn.appliedFiles) {
                                handleApplyFilesForTurn(turn);
                              }
                              onOpenCodeFile(fp.path);
                            }}
                            className="rounded-md border border-[#2B384B] bg-[#0B0F14] px-2.5 py-1 font-mono text-[11px] text-cyan-300 transition-colors hover:border-cyan-400/60 hover:text-cyan-200"
                          >
                            {fp.path}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Suggested Config Updates */}
                  {hasConfigUpdates(turn.response.configUpdates) && (
                    <div className="rounded-lg border border-[#222D3D] bg-[#111720] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#E6EDF3]">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300" />
                          <span>Perubahan Konfigurasi Builder Tersedia</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {turn.appliedConfig ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-emerald-300">
                              <Check className="h-3.5 w-3.5" />
                              Konfigurasi Diperbarui
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleApplyConfigForTurn(turn)}
                              className="rounded-md bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-[#06121A] hover:bg-cyan-400 whitespace-nowrap"
                            >
                              Terapkan Konfigurasi
                            </button>
                          )}
                          {turn.response.shouldRerunPipeline && !isPipelineRunning && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!turn.appliedConfig) handleApplyConfigForTurn(turn);
                                onRerunPipeline();
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/50 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>Bangun Ulang Pipeline</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-[#9FB0C4]">
                        {turn.response.configUpdates?.serverName && (
                          <span>name: {turn.response.configUpdates.serverName}</span>
                        )}
                        {turn.response.configUpdates?.sdkLanguage && (
                          <span>sdk: {turn.response.configUpdates.sdkLanguage}</span>
                        )}
                        {turn.response.configUpdates?.transport && (
                          <span>transport: {turn.response.configUpdates.transport}</span>
                        )}
                        {turn.response.configUpdates?.appendApiSpec && (
                          <span>+ spesifikasi API baru</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      )}
    </section>
  );
}
