import { CheckCircle2, Circle, Loader2, AlertTriangle } from 'lucide-react';
import { AGENT_PIPELINE } from '../data/presets';
import type { AgentKey, AgentRuntimeState } from '../types';

interface PipelineStepperProps {
  activeTab: AgentKey;
  agentStates: Record<AgentKey, AgentRuntimeState>;
  onSelectTab: (key: AgentKey) => void;
}

function formatDuration(ms?: number): string | null {
  if (typeof ms !== 'number') return null;
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} dtk`;
}

export function PipelineStepper({
  activeTab,
  agentStates,
  onSelectTab,
}: PipelineStepperProps) {
  return (
    <section
      aria-label="Pipeline 5 Agen Spesialis MCP"
      className="border-b border-[#222D3D] bg-[#0E131B]"
    >
      <div className="mx-auto max-w-[1680px] px-4 py-3 sm:px-6">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {AGENT_PIPELINE.map((agent) => {
            const state = agentStates[agent.key];
            const isSelected = activeTab === agent.key;
            const durationText = formatDuration(state.durationMs);

            let statusText = 'Menunggu';
            let statusColor = 'text-[#75879E]';
            let icon = <Circle className="h-4 w-4 text-[#52637A] shrink-0" />;

            if (state.status === 'running') {
              statusText = 'Berjalan';
              statusColor = 'text-cyan-300';
              icon = <Loader2 className="h-4 w-4 animate-spin text-cyan-400 shrink-0" />;
            } else if (state.status === 'completed') {
              statusText = 'Selesai';
              statusColor = 'text-emerald-300';
              icon = <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />;
            } else if (state.status === 'error') {
              statusText = 'Gagal';
              statusColor = 'text-rose-300';
              icon = <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />;
            }

            return (
              <button
                key={agent.key}
                type="button"
                onClick={() => onSelectTab(agent.key)}
                className={`group flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                  isSelected
                    ? 'border-cyan-400/70 bg-[#151F2C]'
                    : 'border-[#1E2736] bg-[#111720] hover:border-[#2F4057] hover:bg-[#141C27]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-[#8B9BB0] whitespace-nowrap">
                    {agent.id}. {agent.shortTitle}
                  </span>
                  {icon}
                </div>
                <span className="mt-1 w-full truncate text-[12px] font-semibold text-[#E6EDF3]">
                  {agent.fullTitle}
                </span>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                  <span className={`font-medium ${statusColor}`}>{statusText}</span>
                  {durationText && (
                    <>
                      <span aria-hidden="true" className="text-[#4B5C72]">
                        ·
                      </span>
                      <span className="font-mono text-[#75879E]">{durationText}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
