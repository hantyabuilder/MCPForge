import { useState } from 'react';
import { Play, Square, FileCode2, RotateCcw } from 'lucide-react';
import { API_SPEC_PRESETS } from '../data/presets';
import type { McpBuildConfig, SdkLanguage, TransportType } from '../types';

interface ConfigPanelProps {
  config: McpBuildConfig;
  isRunning: boolean;
  hasAnyOutput: boolean;
  validationError: string | null;
  onChange: (next: McpBuildConfig) => void;
  onBuild: () => void;
  onAbort: () => void;
  onReset: () => void;
}

export function ConfigPanel({
  config,
  isRunning,
  hasAnyOutput,
  validationError,
  onChange,
  onBuild,
  onAbort,
  onReset,
}: ConfigPanelProps) {
  const [presetIndex, setPresetIndex] = useState(0);

  const applyPreset = (index: number) => {
    const preset = API_SPEC_PRESETS[index];
    if (!preset) return;
    setPresetIndex(index);
    onChange({
      serverName: preset.serverName,
      sdkLanguage: preset.sdkLanguage,
      transport: preset.transport,
      apiSpec: preset.spec,
    });
  };

  const handleLoadNextExample = () => {
    const nextIdx = config.apiSpec.trim().length > 0 ? (presetIndex + 1) % API_SPEC_PRESETS.length : presetIndex;
    applyPreset(nextIdx);
  };

  const setSdk = (sdkLanguage: SdkLanguage) => {
    onChange({ ...config, sdkLanguage });
  };

  const setTransport = (transport: TransportType) => {
    onChange({ ...config, transport });
  };

  return (
    <aside className="flex flex-col border-b border-[#222D3D] bg-[#111720] lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between border-b border-[#1E2736] px-5 py-4">
        <div>
          <h2 className="text-[14px] font-semibold text-[#E6EDF3]">Konfigurasi Server MCP</h2>
          <p className="mt-0.5 text-xs text-[#8B9BB0]">Parameter input untuk pipeline 5 agen AI</p>
        </div>
        {hasAnyOutput && !isRunning && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2B384B] px-2.5 py-1.5 text-xs font-medium text-[#9FB0C4] transition-colors hover:border-[#3D506B] hover:text-[#E6EDF3] whitespace-nowrap shrink-0"
            title="Reset hasil build"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="flex-1 space-y-5 p-5">
        {/* Nama MCP Server */}
        <div>
          <label htmlFor="server-name" className="block text-xs font-medium text-[#C8D6E5]">
            Nama MCP Server
          </label>
          <input
            id="server-name"
            type="text"
            value={config.serverName}
            disabled={isRunning}
            onChange={(e) => onChange({ ...config, serverName: e.target.value })}
            placeholder="contoh: fineract-core-mcp"
            className="mt-2 w-full rounded-lg border border-[#273446] bg-[#0B0F14] px-3.5 py-2.5 font-mono text-[13px] text-[#E6EDF3] placeholder-[#52637A] transition-colors focus:border-cyan-400/70 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-60"
          />
          <p className="mt-1.5 text-[11.5px] text-[#75879E]">
            Gunakan kebab-case, mis. <span className="font-mono text-[#9FB0C4]">whatsapp-gateway-mcp</span> atau{' '}
            <span className="font-mono text-[#9FB0C4]">local-rust-builder-mcp</span>.
          </p>
        </div>

        {/* Bahasa & SDK */}
        <div>
          <span className="block text-xs font-medium text-[#C8D6E5]">Bahasa &amp; SDK</span>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => setSdk('typescript')}
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 disabled:opacity-60 ${
                config.sdkLanguage === 'typescript'
                  ? 'border-cyan-400/70 bg-cyan-500/10 text-[#E6EDF3]'
                  : 'border-[#273446] bg-[#0B0F14] text-[#9FB0C4] hover:border-[#3A4C66] hover:text-[#E6EDF3]'
              }`}
            >
              <span className="text-[12.5px] font-medium whitespace-nowrap">TypeScript</span>
              <span className="font-mono text-[11px] text-[#8B9BB0] whitespace-nowrap">@modelcontextprotocol/sdk</span>
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => setSdk('python')}
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 disabled:opacity-60 ${
                config.sdkLanguage === 'python'
                  ? 'border-cyan-400/70 bg-cyan-500/10 text-[#E6EDF3]'
                  : 'border-[#273446] bg-[#0B0F14] text-[#9FB0C4] hover:border-[#3A4C66] hover:text-[#E6EDF3]'
              }`}
            >
              <span className="text-[12.5px] font-medium whitespace-nowrap">Python</span>
              <span className="font-mono text-[11px] text-[#8B9BB0] whitespace-nowrap">FastMCP / mcp</span>
            </button>
          </div>
        </div>

        {/* Jenis Transport */}
        <div>
          <span className="block text-xs font-medium text-[#C8D6E5]">Jenis Transport</span>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => setTransport('stdio')}
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 disabled:opacity-60 ${
                config.transport === 'stdio'
                  ? 'border-emerald-400/70 bg-emerald-500/10 text-[#E6EDF3]'
                  : 'border-[#273446] bg-[#0B0F14] text-[#9FB0C4] hover:border-[#3A4C66] hover:text-[#E6EDF3]'
              }`}
            >
              <span className="text-[12.5px] font-medium whitespace-nowrap">stdio</span>
              <span className="text-[11.5px] text-[#8B9BB0] whitespace-nowrap">Lokal CLI / Desktop</span>
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => setTransport('streamable-http')}
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 disabled:opacity-60 ${
                config.transport === 'streamable-http'
                  ? 'border-emerald-400/70 bg-emerald-500/10 text-[#E6EDF3]'
                  : 'border-[#273446] bg-[#0B0F14] text-[#9FB0C4] hover:border-[#3A4C66] hover:text-[#E6EDF3]'
              }`}
            >
              <span className="text-[12.5px] font-medium whitespace-nowrap">Streamable HTTP / SSE</span>
              <span className="text-[11.5px] text-[#8B9BB0] whitespace-nowrap">Remote Server</span>
            </button>
          </div>
        </div>

        {/* Spesifikasi API */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="api-spec" className="text-xs font-medium text-[#C8D6E5]">
              Spesifikasi API / cURL / Deskripsi Alat
            </label>
            <button
              type="button"
              disabled={isRunning}
              onClick={handleLoadNextExample}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 transition-colors hover:text-cyan-200 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Muat Contoh Spesifikasi API</span>
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {API_SPEC_PRESETS.map((preset, idx) => (
              <button
                key={preset.id}
                type="button"
                disabled={isRunning}
                onClick={() => applyPreset(idx)}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                  config.serverName === preset.serverName
                    ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200'
                    : 'border-[#222D3D] bg-[#0B0F14] text-[#8B9BB0] hover:border-[#33445C] hover:text-[#C8D6E5]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            id="api-spec"
            rows={12}
            disabled={isRunning}
            value={config.apiSpec}
            onChange={(e) => onChange({ ...config, apiSpec: e.target.value })}
            placeholder="Tempel dokumentasi REST API, OpenAPI snippet, contoh cURL, atau deskripsi alat lokal yang ingin dibungkus menjadi MCP Server..."
            className="mt-2.5 w-full resize-y rounded-lg border border-[#273446] bg-[#0B0F14] px-3.5 py-3 font-mono text-[12px] leading-[1.6] text-[#DCE6F0] placeholder-[#52637A] transition-colors focus:border-cyan-400/70 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-60"
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#75879E]">
            <span>Mendukung REST, OpenAPI, cURL, &amp; alat lokal</span>
            <span className="font-mono">{config.apiSpec.length} karakter</span>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200"
          >
            {validationError}
          </div>
        )}
      </div>

      {/* Primary action */}
      <div className="border-t border-[#1E2736] p-5">
        {isRunning ? (
          <button
            type="button"
            onClick={onAbort}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/50 bg-rose-500/15 px-4 py-3 text-[13px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
          >
            <Square className="h-4 w-4 fill-current" />
            <span>Hentikan Pipeline</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onBuild}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 text-[13px] font-semibold text-[#06121A] transition-colors hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Bangun MCP Server Multi-Agent</span>
          </button>
        )}
        <p className="mt-2.5 text-center text-[11px] text-[#75879E]">
          Menjalankan Agen 1 hingga Agen 5 secara berurutan di server
        </p>
      </div>
    </aside>
  );
}
