import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  normalizeAgentError,
  runArchitectAgent,
  runEngineerAgent,
  runIntegrationAgent,
  runSchemaAgent,
  runSecurityAgent,
  streamMcpChat,
} from './server/agents.ts';
import type { ChatContextPayload, ChatHistoryItem } from './server/agents.ts';
import type {
  ArchitectOutput,
  EngineerOutput,
  McpBuildConfig,
  SchemaOutput,
  SecurityOutput,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '4mb' }));

function validateConfig(raw: unknown): McpBuildConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const serverName = typeof obj.serverName === 'string' ? obj.serverName.trim() : '';
  const sdkLanguage = obj.sdkLanguage;
  const transport = obj.transport;
  const apiSpec = typeof obj.apiSpec === 'string' ? obj.apiSpec.trim() : '';

  if (!serverName || serverName.length > 80) return null;
  if (sdkLanguage !== 'typescript' && sdkLanguage !== 'python') return null;
  if (transport !== 'stdio' && transport !== 'streamable-http') return null;
  if (!apiSpec || apiSpec.length < 10 || apiSpec.length > 40000) return null;

  return { serverName, sdkLanguage, transport, apiSpec };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/agents/architect', async (req, res) => {
  try {
    const config = validateConfig(req.body?.config);
    if (!config) {
      res.status(400).json({ error: 'Konfigurasi server atau spesifikasi API tidak valid.' });
      return;
    }
    const output = await runArchitectAgent(config);
    res.json({ output });
  } catch (err) {
    const { status, message } = normalizeAgentError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/agents/schema', async (req, res) => {
  try {
    const config = validateConfig(req.body?.config);
    const architect = req.body?.architect as ArchitectOutput | undefined;
    if (!config || !architect || !Array.isArray(architect.tools)) {
      res.status(400).json({ error: 'Data konfigurasi atau hasil Agen 1 tidak lengkap.' });
      return;
    }
    const output = await runSchemaAgent(config, architect);
    res.json({ output });
  } catch (err) {
    const { status, message } = normalizeAgentError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/agents/engineer', async (req, res) => {
  try {
    const config = validateConfig(req.body?.config);
    const architect = req.body?.architect as ArchitectOutput | undefined;
    const schema = req.body?.schema as SchemaOutput | undefined;
    if (!config || !architect || !schema || !Array.isArray(schema.toolSchemas)) {
      res.status(400).json({ error: 'Data hasil Agen 1 atau Agen 2 tidak lengkap.' });
      return;
    }
    const output = await runEngineerAgent(config, architect, schema);
    res.json({ output });
  } catch (err) {
    const { status, message } = normalizeAgentError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/agents/security', async (req, res) => {
  try {
    const config = validateConfig(req.body?.config);
    const architect = req.body?.architect as ArchitectOutput | undefined;
    const engineer = req.body?.engineer as EngineerOutput | undefined;
    if (!config || !architect || !engineer || !Array.isArray(engineer.files)) {
      res.status(400).json({ error: 'Data hasil Agen 1 atau Agen 3 tidak lengkap.' });
      return;
    }
    const output = await runSecurityAgent(config, architect, engineer);
    res.json({ output });
  } catch (err) {
    const { status, message } = normalizeAgentError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/agents/integration', async (req, res) => {
  try {
    const config = validateConfig(req.body?.config);
    const architect = req.body?.architect as ArchitectOutput | undefined;
    const schema = req.body?.schema as SchemaOutput | undefined;
    const security = req.body?.security as SecurityOutput | undefined;
    if (!config || !architect || !schema || !security || !Array.isArray(security.hardenedFiles)) {
      res.status(400).json({ error: 'Data hasil Agen 1, Agen 2, atau Agen 4 tidak lengkap.' });
      return;
    }
    const output = await runIntegrationAgent(config, architect, schema, security);
    res.json({ output });
  } catch (err) {
    const { status, message } = normalizeAgentError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/chat', async (req, res) => {
  const rawMessages = req.body?.messages;
  const rawContext = req.body?.context;

  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    res.status(400).json({ error: 'Pesan chat tidak boleh kosong.' });
    return;
  }

  const messages: ChatHistoryItem[] = rawMessages
    .filter(
      (m): m is ChatHistoryItem =>
        Boolean(m) &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0,
    )
    .map((m) => ({ role: m.role, text: m.text.slice(0, 8000) }));

  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    res.status(400).json({ error: 'Format riwayat pesan chat tidak valid.' });
    return;
  }

  const ctxObj = (rawContext && typeof rawContext === 'object' ? rawContext : {}) as Record<
    string,
    unknown
  >;

  const context: ChatContextPayload = {
    serverName: typeof ctxObj.serverName === 'string' ? ctxObj.serverName.slice(0, 80) : '',
    sdkLanguage: ctxObj.sdkLanguage === 'python' ? 'python' : 'typescript',
    transport: ctxObj.transport === 'streamable-http' ? 'streamable-http' : 'stdio',
    apiSpec: typeof ctxObj.apiSpec === 'string' ? ctxObj.apiSpec.slice(0, 8000) : '',
    completedAgents: Array.isArray(ctxObj.completedAgents)
      ? ctxObj.completedAgents.filter((a): a is string => typeof a === 'string').slice(0, 5)
      : [],
    toolsSummary: Array.isArray(ctxObj.toolsSummary)
      ? ctxObj.toolsSummary.slice(0, 20)
      : undefined,
    resourcesSummary: Array.isArray(ctxObj.resourcesSummary)
      ? ctxObj.resourcesSummary.filter((r): r is string => typeof r === 'string').slice(0, 20)
      : undefined,
    securitySummary:
      typeof ctxObj.securitySummary === 'string'
        ? ctxObj.securitySummary.slice(0, 1000)
        : undefined,
    overallRiskLevel:
      typeof ctxObj.overallRiskLevel === 'string'
        ? ctxObj.overallRiskLevel.slice(0, 30)
        : undefined,
    inspectorCommand:
      typeof ctxObj.inspectorCommand === 'string'
        ? ctxObj.inspectorCommand.slice(0, 300)
        : undefined,
    runCommand:
      typeof ctxObj.runCommand === 'string' ? ctxObj.runCommand.slice(0, 300) : undefined,
    activeFile:
      ctxObj.activeFile &&
      typeof ctxObj.activeFile === 'object' &&
      typeof (ctxObj.activeFile as { path?: unknown }).path === 'string' &&
      typeof (ctxObj.activeFile as { content?: unknown }).content === 'string'
        ? {
            path: String((ctxObj.activeFile as { path: string }).path).slice(0, 120),
            language: String(
              (ctxObj.activeFile as { language?: string }).language || '',
            ).slice(0, 30),
            content: String((ctxObj.activeFile as { content: string }).content).slice(0, 8000),
          }
        : null,
  };

  const controller = new AbortController();
  req.on('close', () => {
    controller.abort();
  });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    await streamMcpChat({
      messages,
      context,
      signal: controller.signal,
      onDelta: (text) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: 'delta', text })}\n\n`);
        }
      },
    });
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      res.end();
    }
  } catch (err) {
    if (!res.writableEnded) {
      const { message } = normalizeAgentError(err);
      res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
      res.end();
    }
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.use((_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MCPForge server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
