import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  normalizeAgentError,
  runArchitectAgent,
  runBuilderCommandAgent,
  runEngineerAgent,
  runIntegrationAgent,
  runSchemaAgent,
  runSecurityAgent,
} from './server/agents.ts';
import type { BuilderCommandInput } from './server/agents.ts';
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

app.post('/api/builder-command', async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const config = validateConfig(req.body?.config);
    if (!prompt || prompt.length > 6000) {
      res.status(400).json({ error: 'Perintah konsol wajib diisi (maks 6000 karakter).' });
      return;
    }
    if (!config) {
      res.status(400).json({ error: 'Konfigurasi MCP Server saat ini tidak valid.' });
      return;
    }

    const rawTarget = req.body?.target;
    const validTargets = new Set(['auto', 'architect', 'schema', 'engineer', 'security', 'integration']);
    const target = (
      typeof rawTarget === 'string' && validTargets.has(rawTarget) ? rawTarget : 'auto'
    ) as BuilderCommandInput['target'];

    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .filter(
            (h: unknown): h is { prompt: string; reply: string; handledBy: string } =>
              Boolean(h) &&
              typeof (h as { prompt?: unknown }).prompt === 'string' &&
              typeof (h as { reply?: unknown }).reply === 'string',
          )
          .slice(-6)
      : [];

    const currentFiles = Array.isArray(req.body?.currentFiles)
      ? req.body.currentFiles
          .filter(
            (f: unknown): f is { path: string; language: string; description: string; content: string } =>
              Boolean(f) &&
              typeof (f as { path?: unknown }).path === 'string' &&
              typeof (f as { content?: unknown }).content === 'string',
          )
          .slice(0, 12)
          .map((f: { path: string; language: string; description: string; content: string }) => ({
            path: f.path.slice(0, 160),
            language: typeof f.language === 'string' ? f.language.slice(0, 30) : '',
            description: typeof f.description === 'string' ? f.description.slice(0, 300) : '',
            content: f.content.slice(0, 12000),
          }))
      : [];

    const completedAgents = Array.isArray(req.body?.completedAgents)
      ? req.body.completedAgents.filter((a: unknown): a is string => typeof a === 'string').slice(0, 5)
      : [];

    const output = await runBuilderCommandAgent({
      prompt,
      target,
      history,
      config,
      completedAgents,
      toolsSummary: Array.isArray(req.body?.toolsSummary) ? req.body.toolsSummary.slice(0, 20) : undefined,
      resourcesSummary: Array.isArray(req.body?.resourcesSummary)
        ? req.body.resourcesSummary.filter((r: unknown): r is string => typeof r === 'string').slice(0, 20)
        : undefined,
      securitySummary:
        typeof req.body?.securitySummary === 'string' ? req.body.securitySummary.slice(0, 1000) : undefined,
      overallRiskLevel:
        typeof req.body?.overallRiskLevel === 'string' ? req.body.overallRiskLevel.slice(0, 30) : undefined,
      currentFiles,
    });

    res.json({ output });
  } catch (err) {
    const { status, message } = normalizeAgentError(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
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
