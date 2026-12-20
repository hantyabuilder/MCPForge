import { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { AgentCommandConsole } from './components/AgentCommandConsole';
import { AgentDetailView } from './components/AgentDetailView';
import { CodeExplorer } from './components/CodeExplorer';
import { ConfigPanel } from './components/ConfigPanel';
import { PipelineStepper } from './components/PipelineStepper';
import { AGENT_PIPELINE, API_SPEC_PRESETS } from './data/presets';
import type {
  AgentKey,
  AgentRuntimeState,
  ArchitectOutput,
  BuilderConfigUpdates,
  EngineerOutput,
  IntegrationOutput,
  McpBuildConfig,
  PipelineOutputs,
  ProjectFile,
  SchemaOutput,
  SecurityOutput,
} from './types';
import { buildProjectBundle, triggerFileDownload } from './utils/exportProject';

const STORAGE_KEY = 'mcpforge_last_workspace_v1';

const INITIAL_CONFIG: McpBuildConfig = {
  serverName: API_SPEC_PRESETS[0].serverName,
  sdkLanguage: API_SPEC_PRESETS[0].sdkLanguage,
  transport: API_SPEC_PRESETS[0].transport,
  apiSpec: API_SPEC_PRESETS[0].spec,
};

function createIdleStates(): Record<AgentKey, AgentRuntimeState> {
  return {
    architect: { status: 'idle' },
    schema: { status: 'idle' },
    engineer: { status: 'idle' },
    security: { status: 'idle' },
    integration: { status: 'idle' },
  };
}

interface PersistedWorkspace {
  config: McpBuildConfig;
  outputs: PipelineOutputs;
  agentStates: Record<AgentKey, AgentRuntimeState>;
}

function loadWorkspace(): PersistedWorkspace | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedWorkspace;
    if (!parsed?.config || !parsed?.outputs) return null;
    const states = createIdleStates();
    for (const agent of AGENT_PIPELINE) {
      const saved = parsed.agentStates?.[agent.key];
      if (saved && saved.status !== 'running') {
        states[agent.key] = saved;
      } else if (parsed.outputs[agent.key]) {
        states[agent.key] = { status: 'completed' };
      }
    }
    return {
      config: parsed.config,
      outputs: parsed.outputs,
      agentStates: states,
    };
  } catch {
    return null;
  }
}

async function callAgentEndpoint<T>(
  key: AgentKey,
  payload: Record<string, unknown>,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/agents/${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const data = (await response.json().catch(() => ({}))) as {
    output?: T;
    error?: string;
  };

  if (!response.ok || !data.output) {
    throw new Error(
      data.error || `Gagal menjalankan ${key} (HTTP ${response.status}).`,
    );
  }

  return data.output;
}

export default function App() {
  const initialSaved = useRef<PersistedWorkspace | null>(null);
  if (initialSaved.current === null) {
    initialSaved.current = typeof window !== 'undefined' ? loadWorkspace() : null;
  }

  const [config, setConfig] = useState<McpBuildConfig>(
    initialSaved.current?.config ?? INITIAL_CONFIG,
  );
  const [outputs, setOutputs] = useState<PipelineOutputs>(
    initialSaved.current?.outputs ?? {},
  );
  const [agentStates, setAgentStates] = useState<Record<AgentKey, AgentRuntimeState>>(
    initialSaved.current?.agentStates ?? createIdleStates(),
  );
  const [activeTab, setActiveTab] = useState<AgentKey>('architect');
  const [isRunning, setIsRunning] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [codeVersion, setCodeVersion] = useState<'hardened' | 'initial'>('hardened');

  const abortRef = useRef<AbortController | null>(null);
  const consoleSectionRef = useRef<HTMLDivElement | null>(null);
  const consoleInputRef = useRef<HTMLTextAreaElement | null>(null);
  const codeSectionRef = useRef<HTMLDivElement | null>(null);
  const detailSectionRef = useRef<HTMLDivElement | null>(null);
  const clientConfigHintRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedWorkspace = {
        config,
        outputs,
        agentStates,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues silently
    }
  }, [config, outputs, agentStates]);

  const validateBeforeRun = useCallback((): string | null => {
    const cleanName = config.serverName.trim();
    if (!cleanName) {
      return 'Nama MCP Server wajib diisi (contoh: whatsapp-gateway-mcp).';
    }
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,79}$/.test(cleanName)) {
      return 'Nama MCP Server hanya boleh menggunakan huruf, angka, tanda hubung (-), atau underscore (_).';
    }
    if (config.apiSpec.trim().length < 15) {
      return 'Masukkan spesifikasi API, contoh cURL, atau deskripsi alat minimal 15 karakter.';
    }
    return null;
  }, [config]);

  const executePipelineFrom = useCallback(
    async (startKey: AgentKey) => {
      const errMsg = validateBeforeRun();
      if (errMsg) {
        setValidationError(errMsg);
        return;
      }
      setValidationError(null);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const startIndex = AGENT_PIPELINE.findIndex((a) => a.key === startKey);
      const localOutputs: PipelineOutputs = { ...outputs };

      // Clear downstream outputs from startIndex onward so stale artifacts never mix
      if (startIndex === 0) {
        setOutputs({});
        setSelectedFilePath(null);
        setCodeVersion('hardened');
        setAgentStates(createIdleStates());
      } else {
        setOutputs((prev) => {
          const next = { ...prev };
          for (let i = startIndex; i < AGENT_PIPELINE.length; i += 1) {
            delete next[AGENT_PIPELINE[i].key];
          }
          return next;
        });
        setAgentStates((prev) => {
          const next = { ...prev };
          for (let i = startIndex; i < AGENT_PIPELINE.length; i += 1) {
            next[AGENT_PIPELINE[i].key] = { status: 'idle' };
          }
          return next;
        });
      }

      if (startIndex === 0) {
        delete localOutputs.architect;
        delete localOutputs.schema;
        delete localOutputs.engineer;
        delete localOutputs.security;
        delete localOutputs.integration;
      } else {
        for (let i = startIndex; i < AGENT_PIPELINE.length; i += 1) {
          delete localOutputs[AGENT_PIPELINE[i].key];
        }
      }

      setIsRunning(true);

      const cleanConfig: McpBuildConfig = {
        ...config,
        serverName: config.serverName.trim(),
        apiSpec: config.apiSpec.trim(),
      };

      try {
        for (let i = startIndex; i < AGENT_PIPELINE.length; i += 1) {
          if (controller.signal.aborted) break;
          const agent = AGENT_PIPELINE[i];
          setActiveTab(agent.key);
          setAgentStates((prev) => ({
            ...prev,
            [agent.key]: { status: 'running' },
          }));

          const startedAt = Date.now();
          try {
            if (agent.key === 'architect') {
              const out = await callAgentEndpoint<ArchitectOutput>(
                'architect',
                { config: cleanConfig },
                controller.signal,
              );
              localOutputs.architect = out;
              setOutputs((prev) => ({ ...prev, architect: out }));
            } else if (agent.key === 'schema') {
              const out = await callAgentEndpoint<SchemaOutput>(
                'schema',
                { config: cleanConfig, architect: localOutputs.architect },
                controller.signal,
              );
              localOutputs.schema = out;
              setOutputs((prev) => ({ ...prev, schema: out }));
            } else if (agent.key === 'engineer') {
              const out = await callAgentEndpoint<EngineerOutput>(
                'engineer',
                {
                  config: cleanConfig,
                  architect: localOutputs.architect,
                  schema: localOutputs.schema,
                },
                controller.signal,
              );
              localOutputs.engineer = out;
              setOutputs((prev) => ({ ...prev, engineer: out }));
              if (out.files.length > 0) {
                setSelectedFilePath(out.entrypointFile || out.files[0].path);
                setCodeVersion('initial');
              }
            } else if (agent.key === 'security') {
              const out = await callAgentEndpoint<SecurityOutput>(
                'security',
                {
                  config: cleanConfig,
                  architect: localOutputs.architect,
                  engineer: localOutputs.engineer,
                },
                controller.signal,
              );
              localOutputs.security = out;
              setOutputs((prev) => ({ ...prev, security: out }));
              if (out.hardenedFiles.length > 0) {
                setCodeVersion('hardened');
                setSelectedFilePath((curr) =>
                  curr && out.hardenedFiles.some((f) => f.path === curr)
                    ? curr
                    : out.hardenedFiles[0].path,
                );
              }
            } else if (agent.key === 'integration') {
              const out = await callAgentEndpoint<IntegrationOutput>(
                'integration',
                {
                  config: cleanConfig,
                  architect: localOutputs.architect,
                  schema: localOutputs.schema,
                  security: localOutputs.security,
                },
                controller.signal,
              );
              localOutputs.integration = out;
              setOutputs((prev) => ({ ...prev, integration: out }));
            }

            const durationMs = Date.now() - startedAt;
            setAgentStates((prev) => ({
              ...prev,
              [agent.key]: { status: 'completed', durationMs },
            }));
          } catch (err) {
            if (controller.signal.aborted) {
              setAgentStates((prev) => ({
                ...prev,
                [agent.key]: { status: 'idle' },
              }));
              break;
            }
            const message = err instanceof Error ? err.message : String(err);
            setAgentStates((prev) => ({
              ...prev,
              [agent.key]: { status: 'error', error: message },
            }));
            break;
          }
        }
      } finally {
        setIsRunning(false);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [config, outputs, validateBeforeRun],
  );

  const handleAbort = () => {
    abortRef.current?.abort();
    setIsRunning(false);
  };

  const handleReset = () => {
    abortRef.current?.abort();
    setOutputs({});
    setAgentStates(createIdleStates());
    setSelectedFilePath(null);
    setCodeVersion('hardened');
    setActiveTab('architect');
    setValidationError(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const canRetryAgent = (key: AgentKey): boolean => {
    if (key === 'architect') return true;
    if (key === 'schema') return Boolean(outputs.architect);
    if (key === 'engineer') return Boolean(outputs.architect && outputs.schema);
    if (key === 'security') return Boolean(outputs.architect && outputs.engineer);
    if (key === 'integration') {
      return Boolean(outputs.architect && outputs.schema && outputs.security);
    }
    return false;
  };

  const handleOpenCodeFile = (filePath: string) => {
    setSelectedFilePath(filePath);
    if (outputs.security?.hardenedFiles?.some((f) => f.path === filePath)) {
      setCodeVersion('hardened');
    } else if (outputs.engineer?.files?.some((f) => f.path === filePath)) {
      setCodeVersion('initial');
    }
    codeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const mergeFileList = (existing: ProjectFile[], patches: ProjectFile[]): ProjectFile[] => {
    const map = new Map<string, ProjectFile>();
    for (const file of existing) {
      map.set(file.path, file);
    }
    for (const patch of patches) {
      map.set(patch.path, patch);
    }
    return Array.from(map.values());
  };

  const handleApplyFilePatches = (patches: ProjectFile[]) => {
    if (!patches.length) return;
    setOutputs((prev) => {
      if (prev.security?.hardenedFiles?.length) {
        return {
          ...prev,
          security: {
            ...prev.security,
            hardenedFiles: mergeFileList(prev.security.hardenedFiles, patches),
          },
        };
      }
      if (prev.engineer?.files?.length) {
        return {
          ...prev,
          engineer: {
            ...prev.engineer,
            files: mergeFileList(prev.engineer.files, patches),
          },
        };
      }
      return {
        ...prev,
        engineer: {
          summary: 'File proyek awal dibuat melalui Konsol Komando Agen AI.',
          sdkUsed:
            config.sdkLanguage === 'typescript'
              ? '@modelcontextprotocol/sdk'
              : 'mcp / FastMCP',
          transportUsed: config.transport,
          entrypointFile: patches[0].path,
          runCommand:
            config.sdkLanguage === 'typescript' ? 'npm install && npm run build && node dist/index.js' : 'python server.py',
          implementationNotes: ['Dihasilkan dari perintah langsung di Konsol Komando Agen AI.'],
          files: patches,
        },
      };
    });
    if (outputs.security?.hardenedFiles?.length) {
      setCodeVersion('hardened');
    } else {
      setCodeVersion('initial');
    }
    setSelectedFilePath(patches[0].path);
  };

  const handleApplyConfigUpdates = (updates: BuilderConfigUpdates) => {
    setConfig((prev) => ({
      serverName: updates.serverName?.trim() || prev.serverName,
      sdkLanguage: updates.sdkLanguage ?? prev.sdkLanguage,
      transport: updates.transport ?? prev.transport,
      apiSpec: updates.appendApiSpec?.trim()
        ? `${prev.apiSpec.trim()}\n\n${updates.appendApiSpec.trim()}`
        : prev.apiSpec,
    }));
  };

  const hasAnyOutput = Boolean(
    outputs.architect ||
      outputs.schema ||
      outputs.engineer ||
      outputs.security ||
      outputs.integration,
  );

  const handleTopDownload = () => {
    if (!hasAnyOutput) {
      document.getElementById('server-name')?.focus();
      return;
    }
    const bundle = buildProjectBundle(config, outputs, 'md');
    triggerFileDownload(bundle.filename, bundle.content, bundle.mimeType);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F14] text-[#E6EDF3]">
      {/* Top Bar Contract: Brand — Nav Links — 1 Primary Action */}
      <header className="sticky top-0 z-30 border-b border-[#222D3D] bg-[#0B0F14]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#top"
            className="text-[17px] font-bold tracking-tight text-[#E6EDF3] whitespace-nowrap shrink-0"
          >
            MCPForge
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#9FB0C4]">
            <button
              type="button"
              onClick={() => {
                consoleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                window.setTimeout(() => consoleInputRef.current?.focus(), 200);
              }}
              className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
            >
              Konsol Agen
            </button>
            <button
              type="button"
              onClick={() => detailSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-[#E6EDF3] transition-colors whitespace-nowrap shrink-0"
            >
              Pipeline Agen
            </button>
            <button
              type="button"
              onClick={() => codeSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-[#E6EDF3] transition-colors whitespace-nowrap shrink-0"
            >
              Kode &amp; File
            </button>
            <button
              type="button"
              onClick={() => clientConfigHintRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-[#E6EDF3] transition-colors whitespace-nowrap shrink-0"
            >
              Konfigurasi Client
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleTopDownload}
              disabled={!hasAnyOutput}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-[#06121A] transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-[#1E2736] disabled:text-[#75879E] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh Proyek</span>
            </button>
          </div>
        </div>
      </header>

      {/* Top 5-Agent Pipeline Visualization */}
      <PipelineStepper
        activeTab={activeTab}
        agentStates={agentStates}
        onSelectTab={(key) => {
          setActiveTab(key);
          detailSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }}
      />

      {/* Main Split Workspace */}
      <div
        id="top"
        className="mx-auto grid w-full max-w-[1680px] flex-1 grid-cols-1 lg:grid-cols-[380px_1fr] xl:grid-cols-[410px_1fr]"
      >
        {/* Left: MCP Server Configuration Panel */}
        <ConfigPanel
          config={config}
          isRunning={isRunning}
          hasAnyOutput={hasAnyOutput}
          validationError={validationError}
          onChange={(next) => {
            setConfig(next);
            if (validationError) setValidationError(null);
          }}
          onBuild={() => executePipelineFrom('architect')}
          onAbort={handleAbort}
          onReset={handleReset}
        />

        {/* Right: Agent Analysis + Code Explorer & Ready-to-Paste Client Config */}
        <main className="min-w-0 space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E2736] pb-3.5">
            <div>
              <h1 className="text-[20px] font-semibold tracking-tight text-[#E6EDF3]">
                MCPForge Multi-Agent Server Builder
              </h1>
              <p className="mt-0.5 text-[12.5px] text-[#8B9BB0]">
                Rancang arsitektur, skema validasi, kode lengkap, audit keamanan, dan konfigurasi client untuk{' '}
                <span className="font-mono text-cyan-300">{config.serverName || 'mcp-server'}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11.5px] text-[#8B9BB0]">
              <span>{config.sdkLanguage === 'typescript' ? 'TypeScript SDK' : 'Python FastMCP'}</span>
              <span aria-hidden="true">·</span>
              <span>{config.transport === 'stdio' ? 'stdio' : 'Streamable HTTP'}</span>
            </div>
          </div>

          <div ref={consoleSectionRef} className="scroll-mt-20">
            <AgentCommandConsole
              config={config}
              outputs={outputs}
              codeVersion={codeVersion}
              isPipelineRunning={isRunning}
              inputRef={consoleInputRef}
              onApplyFilePatches={handleApplyFilePatches}
              onApplyConfigUpdates={handleApplyConfigUpdates}
              onOpenCodeFile={handleOpenCodeFile}
              onSelectAgentTab={setActiveTab}
              onRerunPipeline={() => void executePipelineFrom('architect')}
            />
          </div>

          <div ref={detailSectionRef} className="scroll-mt-20">
            <AgentDetailView
              activeTab={activeTab}
              agentState={agentStates[activeTab]}
              outputs={outputs}
              isRunning={isRunning}
              canRetry={canRetryAgent(activeTab)}
              onRetryAgent={(key) => executePipelineFrom(key)}
              onOpenCodeFile={handleOpenCodeFile}
            />
          </div>

          <div ref={codeSectionRef} className="scroll-mt-20">
            <CodeExplorer
              config={config}
              outputs={outputs}
              selectedFilePath={selectedFilePath}
              codeVersion={codeVersion}
              onSelectFile={setSelectedFilePath}
              onChangeCodeVersion={setCodeVersion}
            />
          </div>
          <div ref={clientConfigHintRef} className="h-1" aria-hidden="true" />
        </main>
      </div>
    </div>
  );
}
