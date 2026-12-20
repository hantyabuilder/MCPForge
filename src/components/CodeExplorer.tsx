import { useMemo, useState } from 'react';
import {
  Download,
  FileCode,
  FileJson,
  FileText,
  FolderOpen,
  ShieldCheck,
  Braces,
} from 'lucide-react';
import type { McpBuildConfig, PipelineOutputs } from '../types';
import {
  buildProjectBundle,
  getActiveProjectFiles,
  triggerFileDownload,
} from '../utils/exportProject';
import { CodeBlock } from './CodeBlock';
import { CopyButton } from './CopyButton';

interface CodeExplorerProps {
  config: McpBuildConfig;
  outputs: PipelineOutputs;
  selectedFilePath: string | null;
  codeVersion: 'hardened' | 'initial';
  onSelectFile: (path: string) => void;
  onChangeCodeVersion: (v: 'hardened' | 'initial') => void;
}

function getFileIcon(filename: string) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) return <FileJson className="h-3.5 w-3.5 shrink-0 text-amber-300" />;
  if (lower.endsWith('.md') || lower.endsWith('.txt') || lower.includes('.env')) {
    return <FileText className="h-3.5 w-3.5 shrink-0 text-[#9FB0C4]" />;
  }
  return <FileCode className="h-3.5 w-3.5 shrink-0 text-cyan-300" />;
}

export function CodeExplorer({
  config,
  outputs,
  selectedFilePath,
  codeVersion,
  onSelectFile,
  onChangeCodeVersion,
}: CodeExplorerProps) {
  const [activeClientIdx, setActiveClientIdx] = useState(0);

  const hasHardened = Boolean(outputs.security?.hardenedFiles?.length);
  const hasInitial = Boolean(outputs.engineer?.files?.length);

  const files = useMemo(
    () => getActiveProjectFiles(outputs, hasHardened ? codeVersion : 'initial'),
    [outputs, codeVersion, hasHardened],
  );

  const activeFile =
    files.find((f) => f.path === selectedFilePath) ?? files[0] ?? null;

  const clientConfigs = outputs.integration?.clientConfigs ?? [];
  const activeClientConfig = clientConfigs[activeClientIdx] ?? clientConfigs[0] ?? null;

  const canExport = files.length > 0 || Boolean(outputs.architect);

  const handleDownloadBundle = (format: 'md' | 'txt') => {
    const bundle = buildProjectBundle(config, outputs, format);
    triggerFileDownload(bundle.filename, bundle.content, bundle.mimeType);
  };

  const handleDownloadSingleFile = () => {
    if (!activeFile) return;
    const base = activeFile.path.split('/').pop() || 'file.txt';
    triggerFileDownload(base, activeFile.content, 'text/plain;charset=utf-8');
  };

  return (
    <div className="space-y-5">
      {/* Code Viewer & File Tree Card */}
      <section className="overflow-hidden rounded-xl border border-[#222D3D] bg-[#111720]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-cyan-400 shrink-0" />
            <h3 className="text-[14px] font-semibold text-[#E6EDF3]">
              Eksplorasi Kode Proyek MCP Server
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasHardened && hasInitial && (
              <div className="flex items-center rounded-md border border-[#273446] bg-[#0B0F14] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeCodeVersion('hardened')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                    codeVersion === 'hardened'
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'text-[#8B9BB0] hover:text-[#E6EDF3]'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  <span>Diperkuat (Agen 4)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCodeVersion('initial')}
                  className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                    codeVersion === 'initial'
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : 'text-[#8B9BB0] hover:text-[#E6EDF3]'
                  }`}
                >
                  Kode Awal (Agen 3)
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={!canExport}
              onClick={() => handleDownloadBundle('md')}
              className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh Semua (.md)</span>
            </button>
            <button
              type="button"
              disabled={!canExport}
              onClick={() => handleDownloadBundle('txt')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2B384B] bg-[#161E29] px-3 py-1.5 text-xs font-medium text-[#C8D6E5] transition-colors hover:border-[#3E526E] hover:text-[#E6EDF3] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh (.txt)</span>
            </button>
          </div>
        </div>

        {files.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <FileCode className="mx-auto h-7 w-7 text-[#4B5C72]" />
            <p className="mt-3 text-sm font-medium text-[#C8D6E5]">
              Struktur file proyek belum terbentuk
            </p>
            <p className="mt-1 mx-auto max-w-md text-xs text-[#75879E]">
              File kode sumber lengkap (<span className="font-mono text-[#9FB0C4]">src/index.ts</span> /{' '}
              <span className="font-mono text-[#9FB0C4]">server.py</span>, skema, config, dan{' '}
              <span className="font-mono text-[#9FB0C4]">.env.example</span>) akan muncul otomatis setelah Agen 3 &amp; Agen 4 selesai.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr]">
            {/* File tree */}
            <nav
              aria-label="File Tree Proyek MCP"
              className="border-b border-[#1E2736] bg-[#0E131B] p-2.5 md:border-b-0 md:border-r"
            >
              <div className="px-2 pb-2 font-mono text-[11px] font-medium text-[#75879E]">
                {config.serverName || 'mcp-server'}/
              </div>
              <ul className="space-y-0.5">
                {files.map((file) => {
                  const isActive = activeFile?.path === file.path;
                  return (
                    <li key={file.path}>
                      <button
                        type="button"
                        onClick={() => onSelectFile(file.path)}
                        className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left font-mono text-[12px] transition-colors ${
                          isActive
                            ? 'bg-cyan-500/15 text-cyan-200'
                            : 'text-[#9FB0C4] hover:bg-[#161E29] hover:text-[#E6EDF3]'
                        }`}
                      >
                        {getFileIcon(file.path)}
                        <span className="truncate">{file.path}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {/* Code viewer */}
            <div className="min-w-0">
              {activeFile && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] bg-[#141C27] px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate font-mono text-[12.5px] font-medium text-[#E6EDF3]">
                        {activeFile.path}
                      </div>
                      {activeFile.description && (
                        <div className="truncate text-[11px] text-[#8B9BB0]">{activeFile.description}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleDownloadSingleFile}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#2B384B] bg-[#161E29] px-2.5 py-1.5 text-xs font-medium text-[#C8D6E5] transition-colors hover:border-[#3E526E] hover:text-[#E6EDF3] whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>File Ini</span>
                      </button>
                      <CopyButton text={activeFile.content} label="Salin Kode" />
                    </div>
                  </div>
                  <CodeBlock
                    code={activeFile.content}
                    language={activeFile.language}
                    filename={activeFile.path}
                    maxHeightClass="max-h-[520px]"
                  />
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Dedicated Ready-to-Paste Client Config Card */}
      <section className="overflow-hidden rounded-xl border border-[#222D3D] bg-[#111720]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Braces className="h-4 w-4 text-emerald-400 shrink-0" />
            <div>
              <h3 className="text-[14px] font-semibold text-[#E6EDF3]">
                Konfigurasi Client Siap Tempel (<span className="font-mono text-emerald-300">mcpServers</span> JSON)
              </h3>
            </div>
          </div>

          {activeClientConfig && (
            <CopyButton text={activeClientConfig.configJson} label="Salin JSON" />
          )}
        </div>

        {clientConfigs.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-xs leading-relaxed text-[#8B9BB0]">
              Snippet siap salin untuk{' '}
              <span className="font-mono text-[#C8D6E5]">claude_desktop_config.json</span>,{' '}
              <span className="font-mono text-[#C8D6E5]">cline_mcp_settings.json</span>, dan{' '}
              <span className="font-mono text-[#C8D6E5]">mcp_local_client.json</span> akan tersedia setelah Agen 5 selesai.
            </p>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#1E2736] bg-[#0E131B] px-5 py-2.5">
              {clientConfigs.map((cfg, idx) => (
                <button
                  key={cfg.id || cfg.filename}
                  type="button"
                  onClick={() => setActiveClientIdx(idx)}
                  className={`rounded-md border px-3 py-1.5 font-mono text-[11.5px] transition-colors whitespace-nowrap shrink-0 ${
                    activeClientIdx === idx
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                      : 'border-[#222D3D] bg-[#111720] text-[#8B9BB0] hover:border-[#34465E] hover:text-[#E6EDF3]'
                  }`}
                >
                  {cfg.filename}
                </button>
              ))}
            </div>

            {activeClientConfig && (
              <div>
                <div className="border-b border-[#1E2736] bg-[#141C27] px-5 py-2.5 text-xs text-[#9FB0C4]">
                  <span className="font-semibold text-[#E6EDF3]">{activeClientConfig.label}</span>
                  <span aria-hidden="true" className="mx-2 text-[#52637A]">·</span>
                  <span>{activeClientConfig.description}</span>
                </div>
                <CodeBlock
                  code={activeClientConfig.configJson}
                  language="json"
                  showLineNumbers={false}
                  maxHeightClass="max-h-[300px]"
                />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
