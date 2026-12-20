import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
  Database,
  MessageSquareCode,
} from 'lucide-react';
import { AGENT_PIPELINE } from '../data/presets';
import type {
  AgentKey,
  AgentRuntimeState,
  ArchitectOutput,
  EngineerOutput,
  IntegrationOutput,
  PipelineOutputs,
  SchemaOutput,
  SecurityOutput,
} from '../types';
import { CodeBlock } from './CodeBlock';
import { CopyButton } from './CopyButton';
import { MarkdownView } from './MarkdownView';

interface AgentDetailViewProps {
  activeTab: AgentKey;
  agentState: AgentRuntimeState;
  outputs: PipelineOutputs;
  isRunning: boolean;
  canRetry: boolean;
  onRetryAgent: (key: AgentKey) => void;
  onOpenCodeFile: (path: string) => void;
}

function AccessText({ level }: { level: string }) {
  if (level === 'destructive-write') {
    return <span className="font-mono text-[11px] font-medium text-rose-300">destructive-write</span>;
  }
  if (level === 'write') {
    return <span className="font-mono text-[11px] font-medium text-amber-300">write</span>;
  }
  return <span className="font-mono text-[11px] font-medium text-emerald-300">read-only</span>;
}

function SeverityText({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    critical: 'text-rose-300',
    high: 'text-orange-300',
    medium: 'text-amber-300',
    low: 'text-cyan-300',
    info: 'text-[#9FB0C4]',
  };
  return (
    <span className={`font-mono text-[11px] font-semibold uppercase ${map[severity] ?? 'text-[#9FB0C4]'}`}>
      {severity}
    </span>
  );
}

function ArchitectPanel({ data }: { data: ArchitectOutput }) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2736] pb-4">
        <p className="text-[13.5px] leading-relaxed text-[#DCE6F0]">{data.summary}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8B9BB0]">
          <span>
            Domain: <strong className="font-medium text-[#E6EDF3]">{data.serverDomain}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Autentikasi: <strong className="font-medium text-[#E6EDF3]">{data.authStrategy}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-cyan-300">{data.tools.length} Tools</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-emerald-300">{data.resources.length} Resources</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[#C8D6E5]">{data.prompts.length} Prompts</span>
        </div>
      </div>

      {/* Tools */}
      <div>
        <div className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-[#E6EDF3]">
          <Wrench className="h-4 w-4 text-cyan-400" />
          <span>Primitif 1: Tools ({data.tools.length})</span>
        </div>
        <div className="overflow-x-auto rounded-lg border border-[#222D3D]">
          <table className="w-full min-w-[600px] border-collapse text-left text-[12.5px]">
            <thead className="border-b border-[#222D3D] bg-[#141C27] text-[11.5px] font-medium text-[#8B9BB0]">
              <tr>
                <th className="px-3.5 py-2.5">Nama Tool</th>
                <th className="px-3.5 py-2.5">Sumber / Aksi</th>
                <th className="px-3.5 py-2.5">Tingkat Akses</th>
                <th className="px-3.5 py-2.5">Deskripsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2230] bg-[#0D1219]">
              {data.tools.map((tool) => (
                <tr key={tool.name} className="hover:bg-[#121923]">
                  <td className="px-3.5 py-2.5 font-mono text-[12px] font-medium text-cyan-300 whitespace-nowrap">
                    {tool.name}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[11.5px] text-[#9FB0C4]">
                    {tool.httpMethodOrAction} · {tool.sourceEndpoint}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    <AccessText level={tool.accessLevel} />
                  </td>
                  <td className="px-3.5 py-2.5 text-[#C8D6E5]">{tool.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Resources */}
      <div>
        <div className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-[#E6EDF3]">
          <Database className="h-4 w-4 text-emerald-400" />
          <span>Primitif 2: Resources ({data.resources.length})</span>
        </div>
        <div className="divide-y divide-[#1E2736] rounded-lg border border-[#222D3D] bg-[#0D1219]">
          {data.resources.map((res) => (
            <div key={res.uriTemplate} className="px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-[12.5px] font-medium text-emerald-300">{res.uriTemplate}</span>
                <span className="font-mono text-[11px] text-[#75879E]">{res.mimeType}</span>
              </div>
              <p className="mt-1 text-[12.5px] font-medium text-[#E6EDF3]">{res.name}</p>
              <p className="mt-0.5 text-[12px] text-[#9FB0C4]">{res.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Prompts */}
      <div>
        <div className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-[#E6EDF3]">
          <MessageSquareCode className="h-4 w-4 text-cyan-300" />
          <span>Primitif 3: Prompts ({data.prompts.length})</span>
        </div>
        <div className="divide-y divide-[#1E2736] rounded-lg border border-[#222D3D] bg-[#0D1219]">
          {data.prompts.map((pr) => (
            <div key={pr.name} className="px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-[12.5px] font-medium text-cyan-200">{pr.name}</span>
                <span className="font-mono text-[11px] text-[#8B9BB0]">
                  arg: {pr.arguments.length > 0 ? pr.arguments.join(', ') : '(tanpa argumen)'}
                </span>
              </div>
              <p className="mt-1 text-[12.5px] text-[#C8D6E5]">{pr.description}</p>
              <p className="mt-0.5 text-[12px] text-[#8B9BB0]">Tujuan: {pr.templateGoal}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Env Vars */}
      <div>
        <h4 className="mb-2 text-[13px] font-semibold text-[#E6EDF3]">Environment Variables yang Dibutuhkan</h4>
        <div className="overflow-x-auto rounded-lg border border-[#222D3D]">
          <table className="w-full min-w-[520px] border-collapse text-left text-[12px]">
            <thead className="border-b border-[#222D3D] bg-[#141C27] text-[#8B9BB0]">
              <tr>
                <th className="px-3.5 py-2">Variabel</th>
                <th className="px-3.5 py-2">Sifat</th>
                <th className="px-3.5 py-2">Contoh Aman</th>
                <th className="px-3.5 py-2">Fungsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2230] bg-[#0D1219]">
              {data.baseEnvVars.map((env) => (
                <tr key={env.name}>
                  <td className="px-3.5 py-2 font-mono text-cyan-300">{env.name}</td>
                  <td className="px-3.5 py-2 text-[#9FB0C4]">{env.required ? 'Wajib' : 'Opsional'}</td>
                  <td className="px-3.5 py-2 font-mono text-[#75879E]">{env.example}</td>
                  <td className="px-3.5 py-2 text-[#C8D6E5]">{env.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Architecture Notes */}
      {data.architectureNotes && (
        <div className="border-t border-[#1E2736] pt-4">
          <h4 className="mb-2 text-[13px] font-semibold text-[#E6EDF3]">Dokumen Spesifikasi Arsitektur</h4>
          <MarkdownView content={data.architectureNotes} />
        </div>
      )}
    </div>
  );
}

function SchemaPanel({ data }: { data: SchemaOutput }) {
  const [selectedTool, setSelectedTool] = useState(0);
  const current = data.toolSchemas[selectedTool] ?? data.toolSchemas[0];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2736] pb-4">
        <p className="text-[13.5px] leading-relaxed text-[#DCE6F0]">{data.summary}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8B9BB0]">
          <span>
            Pustaka Validasi: <strong className="font-mono text-cyan-300">{data.validationLibrary}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>{data.toolSchemas.length} kontrak tool terdefinisi</span>
        </div>
      </div>

      {/* Design principles */}
      <div>
        <h4 className="mb-2 text-[13px] font-semibold text-[#E6EDF3]">Prinsip Desain Anti-Halusinasi LLM</h4>
        <ul className="space-y-1.5 pl-4 text-[12.5px] text-[#B6C5D6] list-disc">
          {data.designPrinciples.map((p, idx) => (
            <li key={idx}>{p}</li>
          ))}
        </ul>
      </div>

      {/* Tool schema tabs */}
      {current && (
        <div>
          <div className="mb-3 flex flex-wrap gap-1.5 border-b border-[#1E2736] pb-3">
            {data.toolSchemas.map((t, idx) => (
              <button
                key={t.toolName}
                type="button"
                onClick={() => setSelectedTool(idx)}
                className={`rounded-md border px-2.5 py-1.5 font-mono text-[11.5px] transition-colors whitespace-nowrap shrink-0 ${
                  selectedTool === idx
                    ? 'border-cyan-400/70 bg-cyan-500/10 text-cyan-200'
                    : 'border-[#222D3D] bg-[#0D1219] text-[#8B9BB0] hover:border-[#34465E] hover:text-[#DCE6F0]'
                }`}
              >
                {t.toolName}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-[#8B9BB0]">Deskripsi Presisi untuk LLM</div>
              <p className="mt-1 text-[13px] leading-relaxed text-[#E6EDF3]">{current.llmDescription}</p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#222D3D]">
              <table className="w-full min-w-[580px] border-collapse text-left text-[12px]">
                <thead className="border-b border-[#222D3D] bg-[#141C27] text-[#8B9BB0]">
                  <tr>
                    <th className="px-3 py-2">Parameter</th>
                    <th className="px-3 py-2">Tipe</th>
                    <th className="px-3 py-2">Aturan / Constraint</th>
                    <th className="px-3 py-2">Deskripsi Ramah-LLM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2230] bg-[#0D1219]">
                  {current.parameters.map((param) => (
                    <tr key={param.name}>
                      <td className="px-3 py-2 font-mono text-cyan-300 whitespace-nowrap">
                        {param.name}
                        <span className="ml-1 text-[10.5px] text-[#75879E]">
                          {param.required ? '(wajib)' : '(opsional)'}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-[#9FB0C4]">{param.type}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-amber-200/90">{param.constraints}</td>
                      <td className="px-3 py-2 text-[#C8D6E5]">{param.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="overflow-hidden rounded-lg border border-[#222D3D]">
                <div className="flex items-center justify-between border-b border-[#222D3D] bg-[#141C27] px-3 py-2">
                  <span className="text-[11.5px] font-medium text-[#C8D6E5]">Skema Validasi Input</span>
                  <CopyButton text={current.inputSchemaCode} />
                </div>
                <CodeBlock
                  code={current.inputSchemaCode}
                  language={data.validationLibrary.toLowerCase().includes('pydantic') ? 'python' : 'typescript'}
                  showLineNumbers={false}
                  maxHeightClass="max-h-[260px]"
                />
              </div>
              <div className="overflow-hidden rounded-lg border border-[#222D3D]">
                <div className="flex items-center justify-between border-b border-[#222D3D] bg-[#141C27] px-3 py-2">
                  <span className="text-[11.5px] font-medium text-[#C8D6E5]">Contoh Payload Valid (JSON)</span>
                  <CopyButton text={current.validExamplePayloadJson} />
                </div>
                <CodeBlock
                  code={current.validExamplePayloadJson}
                  language="json"
                  showLineNumbers={false}
                  maxHeightClass="max-h-[260px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 text-[12.5px] md:grid-cols-2">
              <div className="rounded-lg border border-[#1E2736] bg-[#0D1219] p-3.5">
                <div className="text-[11.5px] font-medium text-emerald-300">Kontrak Output</div>
                <p className="mt-1 text-[#C8D6E5]">{current.outputContractDescription}</p>
              </div>
              <div className="rounded-lg border border-[#1E2736] bg-[#0D1219] p-3.5">
                <div className="text-[11.5px] font-medium text-amber-300">Panduan Error Terstruktur</div>
                <p className="mt-1 text-[#C8D6E5]">{current.errorGuidance}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Schema Module Code */}
      {data.schemaModuleCode && (
        <div className="overflow-hidden rounded-lg border border-[#222D3D]">
          <div className="flex items-center justify-between border-b border-[#222D3D] bg-[#141C27] px-3.5 py-2">
            <span className="font-mono text-xs font-medium text-[#E6EDF3]">
              Modul Skema Lengkap ({data.validationLibrary})
            </span>
            <CopyButton text={data.schemaModuleCode} />
          </div>
          <CodeBlock
            code={data.schemaModuleCode}
            language={data.validationLibrary.toLowerCase().includes('pydantic') ? 'python' : 'typescript'}
            maxHeightClass="max-h-[340px]"
          />
        </div>
      )}
    </div>
  );
}

function EngineerPanel({
  data,
  onOpenCodeFile,
}: {
  data: EngineerOutput;
  onOpenCodeFile: (path: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2736] pb-4">
        <p className="text-[13.5px] leading-relaxed text-[#DCE6F0]">{data.summary}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8B9BB0]">
          <span>
            SDK: <strong className="font-mono text-cyan-300">{data.sdkUsed}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Transport: <strong className="font-mono text-emerald-300">{data.transportUsed}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Entrypoint: <strong className="font-mono text-[#E6EDF3]">{data.entrypointFile}</strong>
          </span>
        </div>
      </div>

      <div className="rounded-lg border border-[#222D3D] bg-[#0D1219] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#9FB0C4]">Perintah Menjalankan Server</span>
          <CopyButton text={data.runCommand} label="Salin Perintah" />
        </div>
        <div className="mt-2 flex items-center gap-2 font-mono text-[12.5px] text-emerald-300">
          <Terminal className="h-4 w-4 shrink-0 text-[#75879E]" />
          <span className="overflow-x-auto whitespace-nowrap">{data.runCommand}</span>
        </div>
      </div>

      <div>
        <h4 className="mb-2.5 text-[13px] font-semibold text-[#E6EDF3]">
          File yang Dihasilkan ({data.files.length})
        </h4>
        <div className="divide-y divide-[#1E2736] rounded-lg border border-[#222D3D] bg-[#0D1219]">
          {data.files.map((file) => (
            <div key={file.path} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="font-mono text-[12.5px] font-medium text-cyan-300">{file.path}</div>
                <p className="mt-0.5 text-xs text-[#9FB0C4]">{file.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenCodeFile(file.path)}
                className="rounded-md border border-[#2B384B] bg-[#161E29] px-3 py-1.5 text-xs font-medium text-[#E6EDF3] transition-colors hover:border-cyan-400/60 hover:text-cyan-200 whitespace-nowrap shrink-0"
              >
                Buka di Code Viewer
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-[13px] font-semibold text-[#E6EDF3]">Catatan Implementasi</h4>
        <ul className="space-y-1.5 pl-4 text-[12.5px] text-[#B6C5D6] list-disc">
          {data.implementationNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SecurityPanel({
  data,
  onOpenCodeFile,
}: {
  data: SecurityOutput;
  onOpenCodeFile: (path: string) => void;
}) {
  const riskLabelMap: Record<string, { label: string; color: string }> = {
    low: { label: 'Rendah (Hardened)', color: 'text-emerald-300' },
    medium: { label: 'Sedang (Dimitigasi)', color: 'text-amber-300' },
    high: { label: 'Tinggi (Perlu Tinjauan)', color: 'text-orange-300' },
    critical: { label: 'Kritis', color: 'text-rose-300' },
  };
  const risk = riskLabelMap[data.overallRiskLevel] ?? {
    label: data.overallRiskLevel,
    color: 'text-[#E6EDF3]',
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2736] pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0" />
          <span className="text-[13.5px] font-semibold text-[#E6EDF3]">
            Status Risiko Residual: <span className={risk.color}>{risk.label}</span>
          </span>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-[#C8D6E5]">{data.summary}</p>
      </div>

      {/* Checked vectors */}
      <div>
        <h4 className="mb-2.5 text-[13px] font-semibold text-[#E6EDF3]">Pemeriksaan Vektor Keamanan MCP</h4>
        <div className="divide-y divide-[#1E2736] rounded-lg border border-[#222D3D] bg-[#0D1219]">
          {data.checkedVectors.map((vec) => (
            <div key={vec.vector} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-[#E6EDF3]">{vec.vector}</div>
                <p className="mt-0.5 text-xs text-[#9FB0C4]">{vec.detail}</p>
              </div>
              <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0 text-xs font-medium">
                {vec.status === 'pass' ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Aman</span>
                  </>
                ) : vec.status === 'patched' ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                    <span className="text-cyan-300">Diperkuat</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-amber-300">Perhatian</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Findings */}
      {data.findings.length > 0 && (
        <div>
          <h4 className="mb-2.5 text-[13px] font-semibold text-[#E6EDF3]">
            Temuan Audit &amp; Perbaikan ({data.findings.length})
          </h4>
          <div className="overflow-x-auto rounded-lg border border-[#222D3D]">
            <table className="w-full min-w-[640px] border-collapse text-left text-[12px]">
              <thead className="border-b border-[#222D3D] bg-[#141C27] text-[#8B9BB0]">
                <tr>
                  <th className="px-3.5 py-2.5">Severity</th>
                  <th className="px-3.5 py-2.5">Kategori &amp; File</th>
                  <th className="px-3.5 py-2.5">Masalah</th>
                  <th className="px-3.5 py-2.5">Mitigasi</th>
                  <th className="px-3.5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2230] bg-[#0D1219]">
                {data.findings.map((f) => (
                  <tr key={f.id}>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <SeverityText severity={f.severity} />
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-[#E6EDF3]">{f.category}</div>
                      <button
                        type="button"
                        onClick={() => onOpenCodeFile(f.file)}
                        className="mt-0.5 font-mono text-[11px] text-cyan-300 hover:underline"
                      >
                        {f.file}
                      </button>
                    </td>
                    <td className="px-3.5 py-2.5 text-[#C8D6E5]">{f.issue}</td>
                    <td className="px-3.5 py-2.5 text-[#9FB0C4]">{f.remediation}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-[11.5px]">
                      {f.applied ? (
                        <span className="font-medium text-emerald-300">Diterapkan</span>
                      ) : (
                        <span className="font-medium text-amber-300">Manual</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Least privilege matrix */}
      <div>
        <h4 className="mb-2.5 text-[13px] font-semibold text-[#E6EDF3]">
          Matriks Least-Privilege (Pemisahan Read vs Destructive Write)
        </h4>
        <div className="overflow-x-auto rounded-lg border border-[#222D3D]">
          <table className="w-full min-w-[560px] border-collapse text-left text-[12px]">
            <thead className="border-b border-[#222D3D] bg-[#141C27] text-[#8B9BB0]">
              <tr>
                <th className="px-3.5 py-2">Tool</th>
                <th className="px-3.5 py-2">Mode</th>
                <th className="px-3.5 py-2">Guard / Env Gate</th>
                <th className="px-3.5 py-2">Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2230] bg-[#0D1219]">
              {data.leastPrivilegeMatrix.map((entry) => (
                <tr key={entry.toolName}>
                  <td className="px-3.5 py-2 font-mono text-cyan-300 whitespace-nowrap">{entry.toolName}</td>
                  <td className="px-3.5 py-2 whitespace-nowrap">
                    <AccessText level={entry.mode} />
                  </td>
                  <td className="px-3.5 py-2 font-mono text-[11px] text-[#DCE6F0]">{entry.envGateOrGuard}</td>
                  <td className="px-3.5 py-2 text-[#9FB0C4]">{entry.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit report markdown */}
      {data.auditReportMarkdown && (
        <div className="border-t border-[#1E2736] pt-4">
          <h4 className="mb-2 text-[13px] font-semibold text-[#E6EDF3]">Laporan Audit Keamanan Lengkap</h4>
          <MarkdownView content={data.auditReportMarkdown} />
        </div>
      )}
    </div>
  );
}

function IntegrationPanel({ data }: { data: IntegrationOutput }) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2736] pb-4">
        <p className="text-[13.5px] leading-relaxed text-[#DCE6F0]">{data.summary}</p>
      </div>

      {/* Inspector Command */}
      <div className="rounded-lg border border-[#222D3D] bg-[#0D1219] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#C8D6E5]">
            Perintah Pengujian `@modelcontextprotocol/inspector`
          </span>
          <CopyButton text={data.inspectorCommand} label="Salin Perintah" />
        </div>
        <div className="mt-2.5 flex items-center gap-2 overflow-x-auto font-mono text-[12.5px] text-cyan-300">
          <Terminal className="h-4 w-4 shrink-0 text-[#75879E]" />
          <span className="whitespace-nowrap">{data.inspectorCommand}</span>
        </div>
      </div>

      {/* Inspector Guide */}
      <div>
        <h4 className="mb-2.5 text-[13px] font-semibold text-[#E6EDF3]">Panduan Pengujian Bertahap</h4>
        <div className="divide-y divide-[#1E2736] rounded-lg border border-[#222D3D] bg-[#0D1219]">
          {data.inspectorGuide.map((s) => (
            <div key={s.step} className="px-4 py-3">
              <div className="text-[12.5px] font-semibold text-[#E6EDF3]">
                {s.step}. {s.title}
              </div>
              <p className="mt-1 text-[12.5px] text-[#B6C5D6]">{s.instruction}</p>
              <p className="mt-1 text-xs text-emerald-300/90">Hasil yang diharapkan: {s.expectedResult}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Test Scenarios */}
      <div>
        <h4 className="mb-2.5 text-[13px] font-semibold text-[#E6EDF3]">Skenario Uji Payload</h4>
        <div className="space-y-3">
          {data.testScenarios.map((sc, idx) => (
            <div key={idx} className="overflow-hidden rounded-lg border border-[#222D3D] bg-[#0D1219]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] bg-[#141C27] px-3.5 py-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-medium text-cyan-300">{sc.toolName}</span>
                  <span aria-hidden="true" className="text-[#52637A]">·</span>
                  <span className="text-[#DCE6F0]">{sc.scenario}</span>
                </div>
                <CopyButton text={sc.sampleArgsJson} label="Salin Args" />
              </div>
              <CodeBlock code={sc.sampleArgsJson} language="json" showLineNumbers={false} maxHeightClass="max-h-[180px]" />
              <div className="border-t border-[#1E2736] px-3.5 py-2 text-xs text-[#9FB0C4]">
                Ekspektasi: <span className="text-[#DCE6F0]">{sc.expectedBehavior}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* README */}
      {data.readmeMarkdown && (
        <div className="border-t border-[#1E2736] pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[13px] font-semibold text-[#E6EDF3]">Pratinjau README.md</h4>
            <CopyButton text={data.readmeMarkdown} label="Salin README" />
          </div>
          <MarkdownView content={data.readmeMarkdown} />
        </div>
      )}
    </div>
  );
}

export function AgentDetailView({
  activeTab,
  agentState,
  outputs,
  isRunning,
  canRetry,
  onRetryAgent,
  onOpenCodeFile,
}: AgentDetailViewProps) {
  const meta = AGENT_PIPELINE.find((a) => a.key === activeTab)!;
  const output = outputs[activeTab];

  return (
    <div className="rounded-xl border border-[#222D3D] bg-[#111720]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] px-5 py-3.5">
        <div>
          <h3 className="text-[14px] font-semibold text-[#E6EDF3]">
            {meta.roleLabel}: {meta.fullTitle}
          </h3>
          <p className="mt-0.5 text-xs text-[#8B9BB0]">{meta.summary}</p>
        </div>
        {canRetry && !isRunning && (agentState.status === 'error' || agentState.status === 'completed') && (
          <button
            type="button"
            onClick={() => onRetryAgent(activeTab)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2B384B] bg-[#161E29] px-3 py-1.5 text-xs font-medium text-[#E6EDF3] transition-colors hover:border-cyan-400/60 hover:text-cyan-200 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{agentState.status === 'error' ? 'Coba Lagi' : 'Jalankan Ulang'}</span>
          </button>
        )}
      </div>

      <div className="p-5">
        {agentState.status === 'running' && (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
            <p className="mt-4 text-sm font-medium text-[#E6EDF3]">
              {meta.roleLabel} sedang bekerja...
            </p>
            <p className="mt-1 max-w-md text-xs text-[#8B9BB0]">{meta.summary}</p>
          </div>
        )}

        {agentState.status === 'error' && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-rose-200">
                  {meta.roleLabel} mengalami kendala
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-rose-200/90">
                  {agentState.error || 'Terjadi kesalahan saat memanggil server Gemini API.'}
                </p>
                {canRetry && !isRunning && (
                  <button
                    type="button"
                    onClick={() => onRetryAgent(activeTab)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Coba Lagi {meta.roleLabel}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {agentState.status === 'idle' && !output && (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-[#C8D6E5]">
              Belum ada output untuk {meta.roleLabel}
            </p>
            <p className="mt-1.5 mx-auto max-w-md text-xs leading-relaxed text-[#75879E]">
              Atur konfigurasi server di panel kiri, muat contoh spesifikasi API bila diperlukan, lalu klik{' '}
              <span className="font-medium text-cyan-300">Bangun MCP Server Multi-Agent</span>.
            </p>
          </div>
        )}

        {agentState.status !== 'running' && agentState.status !== 'error' && output && (
          <>
            {activeTab === 'architect' && <ArchitectPanel data={output as ArchitectOutput} />}
            {activeTab === 'schema' && <SchemaPanel data={output as SchemaOutput} />}
            {activeTab === 'engineer' && (
              <EngineerPanel data={output as EngineerOutput} onOpenCodeFile={onOpenCodeFile} />
            )}
            {activeTab === 'security' && (
              <SecurityPanel data={output as SecurityOutput} onOpenCodeFile={onOpenCodeFile} />
            )}
            {activeTab === 'integration' && <IntegrationPanel data={output as IntegrationOutput} />}
          </>
        )}
      </div>
    </div>
  );
}
