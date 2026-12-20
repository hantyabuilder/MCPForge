import type { AgentMeta, ApiSpecPreset } from '../types';

export const AGENT_PIPELINE: AgentMeta[] = [
  {
    id: 1,
    key: 'architect',
    shortTitle: 'Arsitek',
    fullTitle: 'API & Capability Architect',
    roleLabel: 'Agen 1',
    summary: 'Memetakan dokumentasi API ke primitif Tools, Resources, dan Prompts MCP.',
  },
  {
    id: 2,
    key: 'schema',
    shortTitle: 'Skema',
    fullTitle: 'LLM-Friendly Schema & Description Designer',
    roleLabel: 'Agen 2',
    summary: 'Merancang skema validasi Zod/Pydantic ketat beserta deskripsi ramah-LLM.',
  },
  {
    id: 3,
    key: 'engineer',
    shortTitle: 'Kode',
    fullTitle: 'MCP Server Code Engineer',
    roleLabel: 'Agen 3',
    summary: 'Menulis seluruh kode sumber proyek MCP Server lengkap tanpa placeholder.',
  },
  {
    id: 4,
    key: 'security',
    shortTitle: 'Keamanan',
    fullTitle: 'MCP Security & Sandbox Auditor',
    roleLabel: 'Agen 4',
    summary: 'Mengaudit celah injection, path traversal, SSRF, leak secret, dan least-privilege.',
  },
  {
    id: 5,
    key: 'integration',
    shortTitle: 'Integrasi',
    fullTitle: 'Integration, Inspector & Client Config Lead',
    roleLabel: 'Agen 5',
    summary: 'Menyusun perintah MCP Inspector, JSON config client, dan README.md.',
  },
];

export const API_SPEC_PRESETS: ApiSpecPreset[] = [
  {
    id: 'whatsapp-gateway',
    label: 'WhatsApp Gateway API',
    serverName: 'whatsapp-gateway-mcp',
    sdkLanguage: 'typescript',
    transport: 'stdio',
    spec: `Base URL: https://api.wagateway.local/v2
Autentikasi: Authorization: Bearer <WA_API_TOKEN>
Header Wajib: Content-Type: application/json

Endpoint REST:
1. GET /instances
   Mengambil daftar nomor WhatsApp aktif dan status koneksinya (connected, qr_pending, disconnected).

2. GET /chats?limit=20&unread_only=false
   Mengambil daftar percakapan terbaru termasuk nama kontak, pesan terakhir, dan timestamp ISO.

3. GET /chats/{chatId}/messages?limit=50
   Membaca riwayat pesan dalam satu percakapan. chatId berformat nomor E.164 (contoh: 6281234567890@s.whatsapp.net).

4. POST /messages/text
   Contoh cURL:
   curl -X POST https://api.wagateway.local/v2/messages/text \\
     -H "Authorization: Bearer $WA_API_TOKEN" \\
     -H "Content-Type: application/json" \\
     -d '{"to":"6281234567890","text":"Halo, pesanan #INV-1042 telah dikirim."}'

5. POST /messages/template
   Mengirim pesan template resmi WhatsApp Business (nama template, kode bahasa id/en, array parameter body).

6. DELETE /messages/{messageId}?for_everyone=true
   Menghapus/menarik pesan yang sudah terkirim (operasi destruktif, perlu pembatasan izin).`,
  },
  {
    id: 'fineract-core',
    label: 'Fineract Core Banking',
    serverName: 'fineract-core-mcp',
    sdkLanguage: 'python',
    transport: 'streamable-http',
    spec: `Base URL: https://fineract.internal/fineract-provider/api/v1
Autentikasi: Authorization: Basic <FINERACT_BASIC_AUTH>
Header Tenant: Fineract-Platform-TenantId: <FINERACT_TENANT_ID>

Endpoint Core Banking:
1. GET /clients?offset=0&limit=25&displayName={query}
   Mencari data nasabah berdasarkan nama atau ID eksternal.

2. GET /clients/{clientId}/accounts
   Mengambil ringkasan rekening tabungan (savingsAccounts) dan pinjaman (loanAccounts) milik nasabah.

3. GET /savingsaccounts/{accountId}?associations=transactions
   Melihat saldo terkini dan mutasi transaksi rekening tabungan.

4. POST /clients
   Membuat profil nasabah baru (officeId, firstname, lastname, externalId, active, dateFormat, locale).

5. POST /loans/{loanId}?command=approve
   Menyetujui pengajuan pinjaman nasabah (operasi sensitif/destruktif yang harus dibatasi dengan konfirmasi & izin khusus).

6. GET /offices
   Daftar kantor cabang (digunakan sebagai resource referensi statis/semi-statis).`,
  },
  {
    id: 'local-rust-builder',
    label: 'Local Rust Builder Tool',
    serverName: 'local-rust-builder-mcp',
    sdkLanguage: 'typescript',
    transport: 'stdio',
    spec: `Deskripsi Alat Lokal:
MCP Server lokal untuk membantu developer memeriksa, mengompilasi, dan menguji proyek Rust (Cargo) di dalam direktori workspace yang diizinkan (env: RUST_WORKSPACE_ROOT).

Operasi yang Dibutuhkan:
1. cargo_check(projectPath, allTargets?)
   Menjalankan pemeriksaan kompilasi tanpa menghasilkan binary. Wajib memvalidasi bahwa projectPath berada di dalam RUST_WORKSPACE_ROOT (cegah path traversal).

2. cargo_test(projectPath, filter?)
   Menjalankan unit/integration test dengan filter nama tes opsional. Tidak boleh menggunakan shell string concatenation (cegah command injection).

3. cargo_clippy(projectPath)
   Menjalankan linter Clippy dalam format JSON ringkas untuk menemukan warning/perbaikan kode.

4. read_cargo_toml(projectPath)
   Membaca isi Cargo.toml untuk memahami dependencies, fitur, dan versi crate sebagai Resource/Tool.

5. cargo_clean(projectPath)
   Menghapus folder target/ untuk membebaskan ruang disk (operasi destruktif, perlu env gate ALLOW_DESTRUCTIVE_OPS=true).`,
  },
];
