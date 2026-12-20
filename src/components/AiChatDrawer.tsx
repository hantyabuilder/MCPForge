import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Send, Square, Trash2, X, Loader2 } from 'lucide-react';
import type { McpBuildConfig, PipelineOutputs, ProjectFile } from '../types';
import { getActiveProjectFiles } from '../utils/exportProject';
import { CopyButton } from './CopyButton';
import { MarkdownView } from './MarkdownView';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
}

interface AiChatDrawerProps {
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  config: McpBuildConfig;
  outputs: PipelineOutputs;
  selectedFilePath: string | null;
  codeVersion: 'hardened' | 'initial';
}

const CHAT_STORAGE_KEY = 'mcpforge_ai_chat_v1';

const QUICK_PROMPTS = [
  'Jelaskan arsitektur & celah keamanan utama server ini',
  'Bagaimana cara debug jika MCP Inspector gagal terhubung?',
  'Buatkan contoh tool baru lengkap beserta skema validasinya',
  'Bantu sesuaikan konfigurasi claude_desktop_config.json',
];

function loadChatHistory(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch {
    return [];
  }
}

export function AiChatDrawer({
  isOpen,
  onToggle,
  config,
  outputs,
  selectedFilePath,
  codeVersion,
}: AiChatDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    typeof window !== 'undefined' ? loadChatHistory() : [],
  );
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore storage errors
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, messages.length]);

  const completedAgents = useMemo(() => {
    const list: string[] = [];
    if (outputs.architect) list.push('Agen 1 (Arsitek)');
    if (outputs.schema) list.push('Agen 2 (Skema)');
    if (outputs.engineer) list.push('Agen 3 (Kode)');
    if (outputs.security) list.push('Agen 4 (Keamanan)');
    if (outputs.integration) list.push('Agen 5 (Integrasi)');
    return list;
  }, [outputs]);

  const activeFile: ProjectFile | null = useMemo(() => {
    const files = getActiveProjectFiles(outputs, codeVersion);
    if (!files.length) return null;
    return files.find((f) => f.path === selectedFilePath) ?? files[0] ?? null;
  }, [outputs, codeVersion, selectedFilePath]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isStreaming) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
    };

    const historyForApi = [...messages.filter((m) => !m.error), userMsg].map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setInput('');
    setIsStreaming(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: historyForApi,
          context: {
            serverName: config.serverName,
            sdkLanguage: config.sdkLanguage,
            transport: config.transport,
            apiSpec: config.apiSpec,
            completedAgents,
            toolsSummary: outputs.architect?.tools?.map((t) => ({
              name: t.name,
              accessLevel: t.accessLevel,
              description: t.description,
            })),
            resourcesSummary: outputs.architect?.resources?.map((r) => r.uriTemplate),
            securitySummary: outputs.security?.summary,
            overallRiskLevel: outputs.security?.overallRiskLevel,
            inspectorCommand: outputs.integration?.inspectorCommand,
            runCommand: outputs.engineer?.runCommand,
            activeFile: activeFile
              ? {
                  path: activeFile.path,
                  language: activeFile.language,
                  content: activeFile.content.slice(0, 6000),
                }
              : null,
          },
        }),
      });

      if (!response.ok || !response.body) {
        const errData = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Gagal menghubungi Asisten AI (HTTP ${response.status}).`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const line = rawEvent.trim();
          if (!line.startsWith('data:')) continue;
          const jsonText = line.slice(5).trim();
          if (!jsonText) continue;

          try {
            const payload = JSON.parse(jsonText) as {
              type?: string;
              text?: string;
              error?: string;
            };
            if (payload.type === 'delta' && payload.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, text: m.text + payload.text } : m,
                ),
              );
            } else if (payload.type === 'error') {
              throw new Error(payload.error || 'Terjadi kesalahan saat streaming respons.');
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message && !(parseErr instanceof SyntaxError)) {
              throw parseErr;
            }
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId && m.text.trim() === ''
            ? {
                ...m,
                text: 'Tidak ada respons teks yang diterima. Silakan coba kirim ulang pertanyaan Anda.',
                error: true,
              }
            : m,
        ),
      );
    } catch (err) {
      if (controller.signal.aborted) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && m.text.trim() === ''
              ? { ...m, text: '(Respons dihentikan)' }
              : m,
          ),
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Terjadi kesalahan koneksi ke Asisten AI.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: msg, error: true } : m,
          ),
        );
      }
    } finally {
      setIsStreaming(false);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setMessages([]);
    try {
      window.localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  return (
    <>
      {/* Floating launcher button when closed */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => onToggle(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-lg border border-cyan-400/60 bg-[#111720] px-4 py-2.5 text-[13px] font-semibold text-cyan-200 shadow-lg shadow-black/40 transition-colors hover:bg-cyan-500/15 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Chatbox AI</span>
        </button>
      )}

      {/* Slide-over docked chatbox */}
      {isOpen && (
        <aside
          aria-label="Chatbox Asisten AI MCPForge"
          className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-[#222D3D] bg-[#0E131B] shadow-2xl shadow-black/60 sm:w-[420px] lg:w-[440px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#222D3D] bg-[#111720] px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-cyan-400 shrink-0" />
                <h2 className="truncate text-[14px] font-semibold text-[#E6EDF3]">
                  Chatbox AI MCPForge
                </h2>
              </div>
              <p className="mt-0.5 truncate font-mono text-[11px] text-[#8B9BB0]">
                {config.serverName || 'mcp-server'} · {completedAgents.length}/5 agen selesai
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  title="Bersihkan percakapan"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#273446] text-[#8B9BB0] transition-colors hover:border-[#3D506B] hover:text-[#E6EDF3]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggle(false)}
                title="Tutup Chatbox AI"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#273446] text-[#8B9BB0] transition-colors hover:border-[#3D506B] hover:text-[#E6EDF3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 ? (
              <div className="py-6">
                <p className="text-[13.5px] font-semibold text-[#E6EDF3]">
                  Tanyakan apa saja tentang MCP Server Anda
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#8B9BB0]">
                  Asisten ini otomatis membaca konfigurasi, spesifikasi API, hasil 5 agen, serta file kode yang sedang Anda buka.
                </p>

                <div className="mt-5 space-y-2">
                  <div className="text-[11px] font-medium text-[#75879E]">Pertanyaan cepat</div>
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="block w-full rounded-lg border border-[#222D3D] bg-[#111720] px-3.5 py-2.5 text-left text-xs leading-relaxed text-[#C8D6E5] transition-colors hover:border-cyan-400/50 hover:bg-[#151F2C] hover:text-[#E6EDF3]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div className="mb-1 flex items-center gap-2 text-[11px] text-[#75879E]">
                    <span>{msg.role === 'user' ? 'Anda' : 'Asisten AI'}</span>
                    {msg.role === 'assistant' && msg.text && !msg.error && (
                      <CopyButton
                        text={msg.text}
                        label="Salin"
                        className="px-1.5 py-0.5 text-[10.5px]"
                      />
                    )}
                  </div>

                  {msg.role === 'user' ? (
                    <div className="max-w-[88%] rounded-lg border border-cyan-500/40 bg-cyan-500/12 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#E6EDF3] whitespace-pre-wrap">
                      {msg.text}
                    </div>
                  ) : msg.error ? (
                    <div className="w-full rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200">
                      {msg.text}
                    </div>
                  ) : msg.text === '' && isStreaming ? (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-[#222D3D] bg-[#111720] px-3.5 py-2.5 text-xs text-[#9FB0C4]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                      <span>Menyusun jawaban...</span>
                    </div>
                  ) : (
                    <div className="w-full rounded-lg border border-[#222D3D] bg-[#111720] px-3.5 py-2.5 text-[13px] leading-relaxed">
                      <MarkdownView content={msg.text} />
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input composer */}
          <div className="border-t border-[#222D3D] bg-[#111720] p-3.5">
            {activeFile && (
              <div className="mb-2 truncate font-mono text-[10.5px] text-[#75879E]">
                Konteks file: <span className="text-cyan-300/90">{activeFile.path}</span>
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Tulis pertanyaan tentang kode, skema, keamanan, atau config MCP..."
                className="flex-1 resize-none rounded-lg border border-[#273446] bg-[#0B0F14] px-3 py-2 text-[13px] leading-relaxed text-[#E6EDF3] placeholder-[#52637A] focus:border-cyan-400/70 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  title="Hentikan jawaban"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-rose-500/50 bg-rose-500/15 text-rose-200 transition-colors hover:bg-rose-500/25"
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendMessage(input)}
                  disabled={!input.trim()}
                  title="Kirim pesan"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-[#06121A] transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-[#1E2736] disabled:text-[#64748B]"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[10.5px] text-[#64748B]">
              Tekan Enter untuk mengirim, Shift+Enter untuk baris baru
            </p>
          </div>
        </aside>
      )}
    </>
  );
}
