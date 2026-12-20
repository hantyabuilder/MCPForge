import React, { useMemo } from 'react';
import { common, createLowlight } from 'lowlight';

const lowlight = createLowlight(common);

type HastNode =
  | { type: 'text'; value: string }
  | { type: 'element'; tagName: string; properties?: { className?: string[] }; children?: HastNode[] };

const LANGUAGE_ALIASES: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  javascript: 'javascript',
  py: 'python',
  python: 'python',
  json: 'json',
  jsonc: 'json',
  sh: 'bash',
  bash: 'bash',
  shell: 'bash',
  zsh: 'bash',
  md: 'markdown',
  markdown: 'markdown',
  yml: 'yaml',
  yaml: 'yaml',
  env: 'ini',
  dotenv: 'ini',
  ini: 'ini',
  toml: 'ini',
  sql: 'sql',
  xml: 'xml',
  html: 'xml',
};

function renderHast(nodes: HastNode[], keyPrefix: string): React.ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (node.type === 'text') {
      return node.value;
    }
    const className = node.properties?.className?.join(' ');
    const children = node.children ? renderHast(node.children, key) : null;
    if (node.tagName === 'span') {
      return (
        <span key={key} className={className}>
          {children}
        </span>
      );
    }
    return <span key={key}>{children}</span>;
  });
}

function resolveLanguage(language?: string, filename?: string): string | null {
  if (language) {
    const norm = language.toLowerCase().trim();
    if (LANGUAGE_ALIASES[norm]) return LANGUAGE_ALIASES[norm];
    if (lowlight.registered(norm)) return norm;
  }
  if (filename) {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.env') || lower.endsWith('.env.example')) return 'ini';
    const ext = lower.split('.').pop();
    if (ext && LANGUAGE_ALIASES[ext]) return LANGUAGE_ALIASES[ext];
  }
  return null;
}

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  showLineNumbers?: boolean;
  maxHeightClass?: string;
}

export function CodeBlock({
  code,
  language,
  filename,
  showLineNumbers = true,
  maxHeightClass = 'max-h-[600px]',
}: CodeBlockProps) {
  const safeCode = code ?? '';
  const lineCount = useMemo(() => safeCode.split('\n').length, [safeCode]);

  const highlighted = useMemo(() => {
    const resolved = resolveLanguage(language, filename);
    if (!resolved) return null;
    try {
      const tree = lowlight.highlight(resolved, safeCode);
      return renderHast(tree.children as HastNode[], 'tok');
    } catch {
      return null;
    }
  }, [safeCode, language, filename]);

  return (
    <div className={`overflow-auto ${maxHeightClass} bg-[#0B0F14] font-mono text-[12.5px] leading-[1.65]`}>
      <div className="flex min-w-max">
        {showLineNumbers && (
          <div
            aria-hidden="true"
            className="select-none border-r border-[#1E2736] bg-[#0D1219] px-3 py-3 text-right text-[#52637A]"
          >
            {Array.from({ length: lineCount }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
        )}
        <pre className="m-0 flex-1 overflow-visible px-4 py-3 text-[#DCE6F0]">
          <code>{highlighted ?? safeCode}</code>
        </pre>
      </div>
    </div>
  );
}
