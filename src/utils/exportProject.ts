import type { McpBuildConfig, PipelineOutputs, ProjectFile } from '../types';

export function getActiveProjectFiles(
  outputs: PipelineOutputs,
  codeVersion: 'hardened' | 'initial',
): ProjectFile[] {
  const baseFiles =
    codeVersion === 'hardened' && outputs.security?.hardenedFiles?.length
      ? outputs.security.hardenedFiles
      : outputs.engineer?.files ?? [];

  if (!outputs.integration?.readmeMarkdown) {
    return baseFiles;
  }

  const hasReadme = baseFiles.some((f) => f.path.toLowerCase() === 'readme.md');
  if (hasReadme) {
    return baseFiles;
  }

  return [
    ...baseFiles,
    {
      path: 'README.md',
      language: 'markdown',
      description: 'Dokumentasi instalasi, pengujian Inspector, dan konfigurasi client (Agen 5).',
      content: outputs.integration.readmeMarkdown,
    },
  ];
}

export function buildProjectBundle(
  config: McpBuildConfig,
  outputs: PipelineOutputs,
  format: 'md' | 'txt',
): { filename: string; content: string; mimeType: string } {
  const isMd = format === 'md';
  const files = getActiveProjectFiles(outputs, 'hardened');
  const lines: string[] = [];

  if (isMd) {
    lines.push(`# ${config.serverName} — MCP Server Project Bundle`);
    lines.push('');
    lines.push(`- **Bahasa & SDK**: ${config.sdkLanguage === 'typescript' ? 'TypeScript (@modelcontextprotocol/sdk)' : 'Python (FastMCP / mcp)'}`);
    lines.push(`- **Transport**: ${config.transport === 'stdio' ? 'stdio (Lokal CLI/Desktop)' : 'Streamable HTTP / SSE (Remote Server)'}`);
    lines.push(`- **Dibangun dengan**: MCPForge Multi-Agent Server Builder`);
    lines.push('');
  } else {
    lines.push('================================================================');
    lines.push(`${config.serverName} — MCP Server Project Bundle`);
    lines.push('================================================================');
    lines.push(`Bahasa & SDK : ${config.sdkLanguage === 'typescript' ? 'TypeScript (@modelcontextprotocol/sdk)' : 'Python (FastMCP / mcp)'}`);
    lines.push(`Transport    : ${config.transport === 'stdio' ? 'stdio (Lokal CLI/Desktop)' : 'Streamable HTTP / SSE (Remote Server)'}`);
    lines.push('Dibangun     : MCPForge Multi-Agent Server Builder');
    lines.push('');
  }

  if (outputs.architect) {
    lines.push(isMd ? '## 1. Spesifikasi Arsitektur MCP (Agen 1)' : '--- 1. SPESIFIKASI ARSITEKTUR MCP (AGEN 1) ---');
    lines.push(outputs.architect.summary);
    lines.push('');
    if (outputs.architect.architectureNotes) {
      lines.push(outputs.architect.architectureNotes);
      lines.push('');
    }
  }

  if (outputs.schema) {
    lines.push(isMd ? '## 2. Desain Skema & Deskripsi Tool (Agen 2)' : '--- 2. DESAIN SKEMA & DESKRIPSI TOOL (AGEN 2) ---');
    lines.push(outputs.schema.summary);
    lines.push('');
  }

  if (outputs.security) {
    lines.push(isMd ? '## 3. Laporan Audit Keamanan (Agen 4)' : '--- 3. LAPORAN AUDIT KEAMANAN (AGEN 4) ---');
    lines.push(`Tingkat Risiko: ${outputs.security.overallRiskLevel.toUpperCase()}`);
    lines.push(outputs.security.auditReportMarkdown || outputs.security.summary);
    lines.push('');
  }

  if (files.length > 0) {
    lines.push(isMd ? '## 4. File Proyek MCP Server' : '--- 4. FILE PROYEK MCP SERVER ---');
    lines.push('');
    for (const file of files) {
      if (isMd) {
        lines.push(`### \`${file.path}\``);
        if (file.description) {
          lines.push(`> ${file.description}`);
        }
        lines.push('');
        const fenceLang = file.language === 'env' ? 'bash' : file.language || '';
        lines.push(`\`\`\`${fenceLang}`);
        lines.push(file.content);
        lines.push('```');
        lines.push('');
      } else {
        lines.push(`FILE: ${file.path}`);
        if (file.description) lines.push(`DESC: ${file.description}`);
        lines.push('----------------------------------------------------------------');
        lines.push(file.content);
        lines.push('----------------------------------------------------------------');
        lines.push('');
      }
    }
  }

  if (outputs.integration) {
    lines.push(isMd ? '## 5. MCP Inspector & Konfigurasi Client (Agen 5)' : '--- 5. MCP INSPECTOR & KONFIGURASI CLIENT (AGEN 5) ---');
    lines.push('');
    lines.push(`Perintah Inspector: ${outputs.integration.inspectorCommand}`);
    lines.push('');
    for (const cfg of outputs.integration.clientConfigs) {
      if (isMd) {
        lines.push(`### ${cfg.label} (\`${cfg.filename}\`)`);
        lines.push('```json');
        lines.push(cfg.configJson);
        lines.push('```');
        lines.push('');
      } else {
        lines.push(`${cfg.label} (${cfg.filename}):`);
        lines.push(cfg.configJson);
        lines.push('');
      }
    }
  }

  const safeName = config.serverName.replace(/[^a-zA-Z0-9-_]/g, '-') || 'mcp-server';
  return {
    filename: `${safeName}-project.${format}`,
    content: lines.join('\n'),
    mimeType: isMd ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
  };
}

export function triggerFileDownload(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
