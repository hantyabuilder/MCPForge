import { GoogleGenAI } from '@google/genai';
import type {
  AgentKey,
  ArchitectOutput,
  EngineerOutput,
  IntegrationOutput,
  McpBuildConfig,
  SchemaOutput,
  SecurityOutput,
} from '../src/types.ts';

const MODEL_NAME = 'gemini-helium';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    const err = new Error(
      'GEMINI_API_KEY belum tersedia di server. Silakan periksa konfigurasi rahasia (Settings > Secrets).',
    );
    (err as Error & { status?: number }).status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sdkLabel(lang: McpBuildConfig['sdkLanguage']): string {
  return lang === 'typescript'
    ? 'TypeScript (@modelcontextprotocol/sdk)'
    : 'Python (FastMCP / mcp)';
}

function transportLabel(transport: McpBuildConfig['transport']): string {
  return transport === 'stdio'
    ? 'stdio (Lokal CLI/Desktop)'
    : 'Streamable HTTP / SSE (Remote Server)';
}

function sanitizeJsonString(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

async function callStructuredAgent<T>(opts: {
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
  thinkingLevel: 'low' | 'medium' | 'high';
}): Promise<T> {
  const ai = getClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: opts.systemInstruction,
        input: opts.prompt,
        generation_config: {
          thinking_level: opts.thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: opts.schema,
        },
        store: false,
      });

      const text = interaction.output_text;
      if (!text || text.trim() === '') {
        throw new Error('Model mengembalikan respons kosong.');
      }

      const cleaned = sanitizeJsonString(text);
      return JSON.parse(cleaned) as T;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        attempt === 0 &&
        (/429|500|502|503|504|overloaded|unavailable|JSON/i.test(msg) ||
          err instanceof SyntaxError);
      if (!isRetryable) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  throw lastError;
}

const ARCHITECT_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'Ringkasan arsitektur MCP dalam Bahasa Indonesia.' },
    serverDomain: { type: 'string', description: 'Domain layanan atau API yang dibungkus.' },
    authStrategy: { type: 'string', description: 'Strategi autentikasi berbasis environment variable.' },
    baseEnvVars: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          required: { type: 'boolean' },
          example: { type: 'string' },
        },
        required: ['name', 'description', 'required', 'example'],
      },
    },
    tools: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Nama tool snake_case yang deskriptif.' },
          description: { type: 'string' },
          httpMethodOrAction: { type: 'string' },
          accessLevel: {
            type: 'string',
            enum: ['read-only', 'write', 'destructive-write'],
          },
          sourceEndpoint: { type: 'string' },
        },
        required: ['name', 'description', 'httpMethodOrAction', 'accessLevel', 'sourceEndpoint'],
      },
    },
    resources: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          uriTemplate: { type: 'string' },
          name: { type: 'string' },
          mimeType: { type: 'string' },
          description: { type: 'string' },
        },
        required: ['uriTemplate', 'name', 'mimeType', 'description'],
      },
    },
    prompts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          arguments: { type: 'array', items: { type: 'string' } },
          templateGoal: { type: 'string' },
        },
        required: ['name', 'description', 'arguments', 'templateGoal'],
      },
    },
    architectureNotes: {
      type: 'string',
      description: 'Dokumen spesifikasi arsitektur MCP terstruktur dalam format Markdown.',
    },
    featureChecklist: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'summary',
    'serverDomain',
    'authStrategy',
    'baseEnvVars',
    'tools',
    'resources',
    'prompts',
    'architectureNotes',
    'featureChecklist',
  ],
};

const SCHEMA_DESIGN_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    validationLibrary: { type: 'string' },
    designPrinciples: { type: 'array', items: { type: 'string' } },
    toolSchemas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          toolName: { type: 'string' },
          llmDescription: { type: 'string' },
          parameters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                type: { type: 'string' },
                required: { type: 'boolean' },
                constraints: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['name', 'type', 'required', 'constraints', 'description'],
            },
          },
          inputSchemaCode: { type: 'string' },
          outputContractDescription: { type: 'string' },
          validExamplePayloadJson: { type: 'string' },
          errorGuidance: { type: 'string' },
        },
        required: [
          'toolName',
          'llmDescription',
          'parameters',
          'inputSchemaCode',
          'outputContractDescription',
          'validExamplePayloadJson',
          'errorGuidance',
        ],
      },
    },
    resourceSchemas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          uriTemplate: { type: 'string' },
          responseFormat: { type: 'string' },
          description: { type: 'string' },
        },
        required: ['uriTemplate', 'responseFormat', 'description'],
      },
    },
    schemaModuleCode: {
      type: 'string',
      description: 'Kode lengkap modul skema validasi (Zod TypeScript atau Pydantic Python).',
    },
  },
  required: [
    'summary',
    'validationLibrary',
    'designPrinciples',
    'toolSchemas',
    'resourceSchemas',
    'schemaModuleCode',
  ],
};

const FILE_ARRAY_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      path: { type: 'string' },
      language: { type: 'string' },
      description: { type: 'string' },
      content: { type: 'string' },
    },
    required: ['path', 'language', 'description', 'content'],
  },
};

const ENGINEER_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    sdkUsed: { type: 'string' },
    transportUsed: { type: 'string' },
    entrypointFile: { type: 'string' },
    runCommand: { type: 'string' },
    implementationNotes: { type: 'array', items: { type: 'string' } },
    files: FILE_ARRAY_SCHEMA,
  },
  required: [
    'summary',
    'sdkUsed',
    'transportUsed',
    'entrypointFile',
    'runCommand',
    'implementationNotes',
    'files',
  ],
};

const SECURITY_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    overallRiskLevel: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
    checkedVectors: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          vector: { type: 'string' },
          status: { type: 'string', enum: ['pass', 'patched', 'warning'] },
          detail: { type: 'string' },
        },
        required: ['vector', 'status', 'detail'],
      },
    },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low', 'info'] },
          category: { type: 'string' },
          file: { type: 'string' },
          issue: { type: 'string' },
          remediation: { type: 'string' },
          applied: { type: 'boolean' },
        },
        required: ['id', 'severity', 'category', 'file', 'issue', 'remediation', 'applied'],
      },
    },
    leastPrivilegeMatrix: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          toolName: { type: 'string' },
          mode: { type: 'string', enum: ['read-only', 'write', 'destructive-write'] },
          envGateOrGuard: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['toolName', 'mode', 'envGateOrGuard', 'rationale'],
      },
    },
    auditReportMarkdown: { type: 'string' },
    hardenedFiles: FILE_ARRAY_SCHEMA,
  },
  required: [
    'summary',
    'overallRiskLevel',
    'checkedVectors',
    'findings',
    'leastPrivilegeMatrix',
    'auditReportMarkdown',
    'hardenedFiles',
  ],
};

const INTEGRATION_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    inspectorCommand: { type: 'string' },
    inspectorGuide: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          step: { type: 'integer' },
          title: { type: 'string' },
          instruction: { type: 'string' },
          expectedResult: { type: 'string' },
        },
        required: ['step', 'title', 'instruction', 'expectedResult'],
      },
    },
    clientConfigs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          filename: { type: 'string' },
          description: { type: 'string' },
          configJson: { type: 'string' },
        },
        required: ['id', 'label', 'filename', 'description', 'configJson'],
      },
    },
    testScenarios: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          toolName: { type: 'string' },
          scenario: { type: 'string' },
          sampleArgsJson: { type: 'string' },
          expectedBehavior: { type: 'string' },
        },
        required: ['toolName', 'scenario', 'sampleArgsJson', 'expectedBehavior'],
      },
    },
    readmeMarkdown: { type: 'string' },
  },
  required: [
    'summary',
    'inspectorCommand',
    'inspectorGuide',
    'clientConfigs',
    'testScenarios',
    'readmeMarkdown',
  ],
};

export async function runArchitectAgent(config: McpBuildConfig): Promise<ArchitectOutput> {
  return callStructuredAgent<ArchitectOutput>({
    thinkingLevel: 'medium',
    systemInstruction:
      'Anda adalah Agen 1: API & Capability Architect (Arsitek Kapabilitas MCP). Tugas Anda menganalisis dokumentasi API mentah (REST/OpenAPI/cURL) atau deskripsi alat lokal lalu memetakannya ke 3 primitif utama Model Context Protocol: Tools (fungsi aksi yang dapat dipanggil LLM), Resources (data URI statis/dinamis untuk konteks), dan Prompts (template instruksi siap pakai). Gunakan Bahasa Indonesia yang teknis, presisi, dan ringkas. Gunakan nama tool snake_case yang konsisten dan klasifikasikan accessLevel secara ketat (read-only, write, destructive-write).',
    prompt: `Rancang spesifikasi arsitektur MCP Server berikut:
- Nama Server: ${config.serverName}
- Bahasa & SDK: ${sdkLabel(config.sdkLanguage)}
- Transport: ${transportLabel(config.transport)}

Spesifikasi API / Contoh cURL / Deskripsi Alat:
"""
${config.apiSpec}
"""

Pastikan Anda merancang:
- Minimal 4-7 Tools yang benar-benar relevan dengan spesifikasi (termasuk pemisahan operasi baca, ubah, dan aksi berisiko tinggi jika ada).
- Minimal 2-4 Resources dengan uriTemplate yang valid (mis. ${config.serverName}://...).
- Minimal 2-3 Prompts siap pakai dengan argumen yang jelas.
- Daftar environment variable yang dibutuhkan (tanpa nilai rahasia sungguhan).
- architectureNotes dalam format Markdown yang terstruktur dan jelas.`,
    schema: ARCHITECT_SCHEMA,
  });
}

export async function runSchemaAgent(
  config: McpBuildConfig,
  architect: ArchitectOutput,
): Promise<SchemaOutput> {
  const isTs = config.sdkLanguage === 'typescript';
  return callStructuredAgent<SchemaOutput>({
    thinkingLevel: 'medium',
    systemInstruction: `Anda adalah Agen 2: LLM-Friendly Schema & Description Designer. Tugas Anda merancang skema validasi input yang ketat menggunakan ${
      isTs ? 'Zod untuk TypeScript' : 'Pydantic v2 BaseModel & Type Hints untuk Python'
    } serta menulis deskripsi tool dan parameter yang sangat presisi sehingga LLM tidak berhalusinasi atau salah mengisi argumen saat memanggil tool. Selalu gunakan Bahasa Indonesia untuk penjelasan/ringkasan dan pastikan contoh JSON valid serta kode skema lengkap tanpa placeholder.`,
    prompt: `Berdasarkan spesifikasi arsitektur dari Agen 1 untuk server "${config.serverName}" (${sdkLabel(config.sdkLanguage)}):

${JSON.stringify(architect, null, 2)}

Tugas:
1. Untuk SETIAP tool dari Agen 1, definisikan:
   - llmDescription: Deskripsi tool yang sangat eksplisit (kapan dipakai, kapan JANGAN dipakai, format output).
   - parameters: Validasi tipe, constraint (regex/min/max/enum/default), dan deskripsi jelas.
   - inputSchemaCode: Cuplikan definisi ${isTs ? 'Zod schema' : 'Pydantic model'}.
   - outputContractDescription: Kontrak respons sukses.
   - validExamplePayloadJson: String JSON payload input yang valid.
   - errorGuidance: Bagaimana error dikembalikan ke LLM secara terstruktur.
2. Buat schemaModuleCode: File modul lengkap (${isTs ? 'src/schemas.ts' : 'schemas.py'}) yang dapat langsung diimpor oleh Agen 3.`,
    schema: SCHEMA_DESIGN_SCHEMA,
  });
}

export async function runEngineerAgent(
  config: McpBuildConfig,
  architect: ArchitectOutput,
  schema: SchemaOutput,
): Promise<EngineerOutput> {
  const isTs = config.sdkLanguage === 'typescript';
  const requiredFiles = isTs
    ? 'src/index.ts, src/schemas.ts, package.json, tsconfig.json, .env.example'
    : 'server.py, schemas.py, requirements.txt, .env.example';
  const transportInstructions =
    config.transport === 'stdio'
      ? isTs
        ? 'Gunakan StdioServerTransport dari @modelcontextprotocol/sdk/server/stdio.js. Penting: jangan menulis log biasa ke stdout (gunakan console.error).'
        : 'Gunakan transport stdio (mcp.run(transport="stdio")). Jangan mencetak log ke stdout (gunakan logging ke stderr).'
      : isTs
        ? 'Gunakan StreamableHTTPServerTransport (atau SSEServerTransport dengan Express jika lebih cocok) lengkap dengan health endpoint, CORS terbatas, dan validasi Bearer token opsional untuk server remote.'
        : 'Gunakan Streamable HTTP / SSE transport pada FastMCP / Starlette/Uvicorn dengan dukungan host/port via env var dan auth header Bearer token.';

  return callStructuredAgent<EngineerOutput>({
    thinkingLevel: 'high',
    systemInstruction: `Anda adalah Agen 3: MCP Server Code Engineer. Tugas Anda menulis SELURUH kode sumber proyek MCP Server secara LENGKAP, siap jalan, dan TANPA placeholder ("// TODO", "...", atau stub kosong). Gunakan SDK resmi (${
      isTs ? '@modelcontextprotocol/sdk' : 'mcp / FastMCP'
    }). Semua panggilan API autentikasi wajib membaca dari environment variables. Tangani error secara terstruktur dan jelas bagi LLM menggunakan isError: true (${
      isTs ? 'pada respons tool MCP' : 'atau struktur CallToolResult / pesan error terformat jelas'
    }).`,
    prompt: `Tulis proyek MCP Server lengkap untuk:
- Nama Server: ${config.serverName}
- Bahasa & SDK: ${sdkLabel(config.sdkLanguage)}
- Transport: ${transportLabel(config.transport)}
- Persyaratan Transport: ${transportInstructions}
- File WAJIB dihasilkan: ${requiredFiles}

Spesifikasi API Asli:
"""
${config.apiSpec}
"""

Output Agen 1 (Arsitektur):
${JSON.stringify(
  {
    serverDomain: architect.serverDomain,
    authStrategy: architect.authStrategy,
    baseEnvVars: architect.baseEnvVars,
    tools: architect.tools,
    resources: architect.resources,
    prompts: architect.prompts,
  },
  null,
  2,
)}

Output Agen 2 (Skema & Kontrak):
${JSON.stringify(
  {
    validationLibrary: schema.validationLibrary,
    toolSchemas: schema.toolSchemas.map((t) => ({
      toolName: t.toolName,
      llmDescription: t.llmDescription,
      parameters: t.parameters,
      errorGuidance: t.errorGuidance,
    })),
    schemaModuleCode: schema.schemaModuleCode,
  },
  null,
  2,
)}

Pastikan setiap tool, resource, dan prompt dari Agen 1 terimplementasi penuh di kode sumber dengan validasi ketat dari Agen 2, timeout HTTP/eksekusi yang wajar, dan pesan error ramah-LLM.`,
    schema: ENGINEER_SCHEMA,
  });
}

export async function runSecurityAgent(
  config: McpBuildConfig,
  architect: ArchitectOutput,
  engineer: EngineerOutput,
): Promise<SecurityOutput> {
  return callStructuredAgent<SecurityOutput>({
    thinkingLevel: 'high',
    systemInstruction:
      'Anda adalah Agen 4: MCP Security & Sandbox Auditor. Tugas Anda mengaudit secara mendalam kode MCP Server dari Agen 3 terhadap vektor serangan krusial: Command Injection, Path Traversal (jika ada akses file lokal), SSRF (validasi URL/allowlist/blokir metadata & IP privat bila relevan), kebocoran API Key/Token di pesan error atau log, validasi input & ukuran payload, serta prinsip Least-Privilege (memisahkan operasi read-only vs destructive-write dengan feature flag env seperti ALLOW_DESTRUCTIVE_OPS=false). Setelah mengaudit, hasilkan versi kode yang SUDAH DIPERKUAT (hardenedFiles) secara lengkap tanpa placeholder atau pemotongan kode.',
    prompt: `Audit keamanan dan perkuat kode proyek MCP Server "${config.serverName}" (${sdkLabel(config.sdkLanguage)}, ${transportLabel(config.transport)}).

Daftar Tool & Tingkat Akses (Agen 1):
${JSON.stringify(architect.tools, null, 2)}

File Kode dari Agen 3:
${JSON.stringify(engineer.files, null, 2)}

Persyaratan Output:
1. checkedVectors: Evaluasi minimal 6 vektor (Command Injection, Path Traversal, SSRF & Validasi Endpoint, Kebocoran Kredensial/Secret di Error/Log, Validasi Input & Rate/Timeout, Pemisahan Least-Privilege).
2. findings: Daftar temuan konkret dari kode Agen 3 beserta file, severity, issue, remediation, dan applied: true jika telah diperbaiki pada hardenedFiles.
3. leastPrivilegeMatrix: Matriks guard/env gate untuk setiap tool (mis. read-only langsung aktif, destructive-write wajib env gate ALLOW_DESTRUCTIVE_TOOLS=true).
4. auditReportMarkdown: Laporan audit keamanan terstruktur dalam Bahasa Indonesia.
5. hardenedFiles: Kembalikan SELURUH file proyek (minimal sama lengkapnya dengan Agen 3) dalam versi yang sudah diperkuat secara nyata di kode sumber (sanitasi error agar token tidak bocor, timeout, validasi URL/path/argumen, dan guard least-privilege).`,
    schema: SECURITY_SCHEMA,
  });
}

export async function runIntegrationAgent(
  config: McpBuildConfig,
  architect: ArchitectOutput,
  schema: SchemaOutput,
  security: SecurityOutput,
): Promise<IntegrationOutput> {
  const isTs = config.sdkLanguage === 'typescript';
  const isStdio = config.transport === 'stdio';
  return callStructuredAgent<IntegrationOutput>({
    thinkingLevel: 'medium',
    systemInstruction:
      'Anda adalah Agen 5: Integration, Inspector & Client Config Lead. Tugas Anda menyusun panduan pengujian praktis menggunakan @modelcontextprotocol/inspector, menyiapkan file konfigurasi JSON siap tempel dengan format standar "mcpServers" untuk claude_desktop_config.json, cline_mcp_settings.json, dan mcp_local_client.json, skenario pengujian payload, serta README.md lengkap berbahasa Indonesia. Pastikan setiap configJson adalah string JSON valid yang dapat langsung disalin dan di-parse.',
    prompt: `Buat panduan integrasi, perintah MCP Inspector, konfigurasi client JSON, dan README.md untuk server MCP berikut:
- Nama Server: ${config.serverName}
- Bahasa & SDK: ${sdkLabel(config.sdkLanguage)}
- Transport: ${transportLabel(config.transport)}
- Env Vars dibutuhkan: ${JSON.stringify(architect.baseEnvVars)}
- File proyek final (sudah di-harden Agen 4): ${JSON.stringify(security.hardenedFiles.map((f) => ({ path: f.path, description: f.description })))}
- Ringkasan Tool & contoh payload: ${JSON.stringify(
      schema.toolSchemas.map((t) => ({
        toolName: t.toolName,
        validExamplePayloadJson: t.validExamplePayloadJson,
      })),
    )}

Pastikan:
1. inspectorCommand: perintah akurat menggunakan npx @modelcontextprotocol/inspector (${
      isStdio
        ? isTs
          ? 'node dist/index.js'
          : 'python server.py'
        : 'URL remote endpoint Streamable HTTP / SSE'
    }).
2. clientConfigs: TEPAT 3 entri:
   - id: "claude-desktop", filename: "claude_desktop_config.json"
   - id: "cline", filename: "cline_mcp_settings.json"
   - id: "local-client", filename: "mcp_local_client.json"
   Semua configJson WAJIB berupa JSON valid dengan root key "mcpServers" berisi entri "${config.serverName}". Untuk transport stdio sertakan "command", "args", dan "env" (placeholder aman). Untuk transport streamable-http sertakan URL endpoint dan header/konfigurasi yang kompatibel untuk client MCP tersebut (dengan catatan kompatibilitas jika perlu).
3. testScenarios: Minimal 3 skenario pengujian konkret untuk tool utama.
4. readmeMarkdown: README.md lengkap mencakup instalasi, konfigurasi env, mode keamanan least-privilege, menjalankan server, pengujian Inspector, dan daftar Tools/Resources/Prompts.`,
    schema: INTEGRATION_SCHEMA,
  });
}

export function normalizeAgentError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const customStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (/API_KEY_INVALID|403|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message:
        'Akses Gemini API ditolak atau kunci tidak valid. Silakan periksa API key di panel Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message:
        'Kuota Gemini API sedang penuh (429). Tunggu beberapa saat lalu klik Coba Lagi pada agen ini, atau periksa kuota di Settings > Secrets.',
    };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return {
      status: 404,
      message: 'Model atau endpoint Gemini API tidak ditemukan (404).',
    };
  }
  return {
    status: customStatus && customStatus >= 400 && customStatus < 600 ? customStatus : 500,
    message: raw || 'Terjadi kesalahan internal saat menjalankan agen AI.',
  };
}

export interface BuilderCommandInput {
  prompt: string;
  target: 'auto' | AgentKey;
  history: Array<{ prompt: string; reply: string; handledBy: string }>;
  config: McpBuildConfig;
  completedAgents: string[];
  toolsSummary?: Array<{ name: string; accessLevel: string; description: string }>;
  resourcesSummary?: string[];
  securitySummary?: string;
  overallRiskLevel?: string;
  currentFiles: Array<{ path: string; language: string; description: string; content: string }>;
}

export interface BuilderCommandResult {
  handledBy: AgentKey;
  summaryTitle: string;
  replyMarkdown: string;
  filePatches: Array<{ path: string; language: string; description: string; content: string }>;
  configUpdates?: {
    serverName?: string;
    sdkLanguage?: McpBuildConfig['sdkLanguage'];
    transport?: McpBuildConfig['transport'];
    appendApiSpec?: string;
  } | null;
  shouldRerunPipeline?: boolean;
}

const BUILDER_COMMAND_SCHEMA = {
  type: 'object',
  properties: {
    handledBy: {
      type: 'string',
      enum: ['architect', 'schema', 'engineer', 'security', 'integration'],
      description: 'Agen spesialis yang paling tepat menangani perintah ini.',
    },
    summaryTitle: {
      type: 'string',
      description: 'Judul singkat tindakan/jawaban (maks 10 kata, gaya log engineering).',
    },
    replyMarkdown: {
      type: 'string',
      description: 'Penjelasan teknis ringkas dalam Bahasa Indonesia (format Markdown).',
    },
    filePatches: {
      type: 'array',
      description:
        'Daftar file proyek yang DIBUAT atau DIMODIFIKASI secara lengkap (tanpa placeholder/potongan). Kosongkan [] jika perintah hanya berupa pertanyaan analisis.',
      items: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          language: { type: 'string' },
          description: { type: 'string' },
          content: { type: 'string' },
        },
        required: ['path', 'language', 'description', 'content'],
      },
    },
    configUpdates: {
      type: 'object',
      description:
        'Opsional. Diisi jika user meminta perubahan konfigurasi server (nama, SDK, transport, atau menambah endpoint ke spesifikasi API).',
      properties: {
        serverName: { type: 'string' },
        sdkLanguage: { type: 'string', enum: ['typescript', 'python'] },
        transport: { type: 'string', enum: ['stdio', 'streamable-http'] },
        appendApiSpec: { type: 'string' },
      },
    },
    shouldRerunPipeline: {
      type: 'boolean',
      description:
        'True jika perubahan bersifat struktural besar (mis. ganti bahasa SDK atau transport) sehingga user disarankan menjalankan ulang pipeline 5 agen.',
    },
  },
  required: ['handledBy', 'summaryTitle', 'replyMarkdown', 'filePatches'],
};

export async function runBuilderCommandAgent(
  input: BuilderCommandInput,
): Promise<BuilderCommandResult> {
  const targetHint =
    input.target === 'auto'
      ? 'Pilih otomatis agen spesialis yang paling tepat (architect / schema / engineer / security / integration).'
      : `Arahkan perintah ini secara eksplisit ke agen: ${input.target}.`;

  const filesDigest =
    input.currentFiles.length > 0
      ? input.currentFiles
          .map(
            (f) =>
              `--- FILE: ${f.path} (${f.language}) ---\n${f.content.slice(0, 7500)}`,
          )
          .join('\n\n')
      : '(Belum ada file proyek yang dihasilkan oleh Agen 3/4.)';

  const recentHistory =
    input.history.length > 0
      ? input.history
          .slice(-6)
          .map((h) => `> Perintah: ${h.prompt}\n  [${h.handledBy}] ${h.reply.slice(0, 400)}`)
          .join('\n\n')
      : '(Belum ada riwayat perintah sebelumnya.)';

  return callStructuredAgent<BuilderCommandResult>({
    thinkingLevel: 'medium',
    systemInstruction: `Anda adalah Konsol Komando Multi-Agent di dalam MCPForge — bukan chatbot customer service.
Jawab dengan gaya insinyur sistem MCP yang lugas, langsung ke inti, teknis, dan berorientasi tindakan (tanpa basa-basi CS seperti "Halo, ada yang bisa saya bantu?").

Aturan kerja:
1. ${targetHint}
2. Jika pengguna meminta **mengubah kode, menambah tool/resource/prompt, memperketat keamanan, atau mengubah config JSON**, Anda WAJIB mengisi \`filePatches\` dengan ISI FILE LENGKAP (tanpa TODO/placeholder/potongan "...").
3. Jika pengguna meminta **mengubah konfigurasi builder** (mis. ganti bahasa ke Python/TypeScript, ganti transport ke Streamable HTTP/stdio, ubah nama server, atau menambahkan endpoint baru ke spesifikasi API), isi \`configUpdates\` dan set \`shouldRerunPipeline: true\` bila relevan.
4. Jika pengguna hanya **bertanya / minta analisis / debugging**, biarkan \`filePatches\` kosong \`[]\` dan jelaskan secara konkret.
5. Gunakan Bahasa Indonesia teknis yang bersih dan ringkas. Jangan pernah menuliskan API key sungguhan.`,
    prompt: `Konfigurasi Builder Saat Ini:
- Nama Server: ${input.config.serverName}
- Bahasa & SDK: ${sdkLabel(input.config.sdkLanguage)}
- Transport: ${transportLabel(input.config.transport)}
- Agen selesai: ${input.completedAgents.length ? input.completedAgents.join(', ') : 'belum ada'}
- Risiko keamanan: ${input.overallRiskLevel || '-'}
- Ringkasan keamanan: ${input.securitySummary || '-'}
- Tools aktif: ${input.toolsSummary?.length ? JSON.stringify(input.toolsSummary) : '(kosong)'}
- Resources aktif: ${input.resourcesSummary?.length ? input.resourcesSummary.join(', ') : '(kosong)'}

Spesifikasi API:
"""
${input.config.apiSpec.slice(0, 4000)}
"""

File Proyek Saat Ini:
${filesDigest}

Riwayat Perintah Terakhir:
${recentHistory}

PERINTAH USER SAAT INI:
"""
${input.prompt}
"""`,
    schema: BUILDER_COMMAND_SCHEMA,
  });
}

export type ValidAgentKey = AgentKey;
