# MCPForge Multi-Agent Server Builder

Aplikasi web interaktif untuk merancang arsitektur, skema validasi, kode sumber lengkap, audit keamanan, serta konfigurasi client bagi sebuah **Model Context Protocol (MCP) Server** kustom dari nol dengan menggerakkan tim **5 Agen AI spesialis** secara berurutan menggunakan Gemini API (`@google/genai`).

## Fitur Utama

- **Pipeline 5 Agen Spesialis Berurutan**
  1. **Agen 1 — API & Capability Architect**: Menganalisis dokumentasi REST API, OpenAPI, cURL, atau deskripsi alat lokal lalu memetakannya ke 3 primitif utama MCP (`Tools`, `Resources`, dan `Prompts`) beserta kebutuhan environment variables.
  2. **Agen 2 — LLM-Friendly Schema & Description Designer**: Merancang skema validasi input ketat menggunakan **Zod** (TypeScript) atau **Pydantic v2** (Python) beserta deskripsi tool/parameter yang presisi untuk meminimalkan halusinasi LLM.
  3. **Agen 3 — MCP Server Code Engineer**: Menulis seluruh kode proyek MCP Server lengkap tanpa placeholder menggunakan SDK resmi (`@modelcontextprotocol/sdk` untuk TypeScript atau `mcp` / `FastMCP` untuk Python), mendukung transport `stdio` maupun `Streamable HTTP / SSE`, serta error terstruktur (`isError: true`).
  4. **Agen 4 — MCP Security & Sandbox Auditor**: Mengaudit kode dari Agen 3 terhadap celah command injection, path traversal, SSRF, kebocoran kredensial di pesan error/log, validasi input, dan prinsip *least-privilege*, lalu menghasilkan versi kode yang sudah diperkuat (*hardened*).
  5. **Agen 5 — Integration, Inspector & Client Config Lead**: Menyusun perintah pengujian `@modelcontextprotocol/inspector`, panduan langkah uji, snippet JSON `mcpServers` siap tempel (`claude_desktop_config.json`, `cline_mcp_settings.json`, `mcp_local_client.json`), serta `README.md` proyek.
- **Konsol Komando Agen AI (Inline Builder Console)**: Terintegrasi langsung di ruang kerja untuk mengirim instruksi lanjutan ke agen spesifik (`@otomatis`, `@arsitek`, `@skema`, `@kode`, `@keamanan`, `@integrasi`) guna memodifikasi atau menambah file proyek, memperketat keamanan, maupun mengubah konfigurasi server secara langsung.
- **Eksplorasi Kode & Ekspor Proyek**: File tree interaktif, code viewer dengan syntax highlighting (`lowlight`), perbandingan versi **Diperkuat (Agen 4)** vs **Kode Awal (Agen 3)**, salin cepat konfigurasi JSON client, unduh per file, atau unduh seluruh proyek sebagai bundel `.md` / `.txt`.
- **Ketahanan & Kontrol Pipeline**: Dukungan pembatalan (*abort*) saat pipeline berjalan, tombol **Coba Lagi / Jalankan Ulang** dari agen tertentu tanpa mengulang dari awal, serta penyimpanan workspace terakhir di `localStorage`.
- **Preset Contoh Spesifikasi API**: Dilengkapi 3 preset siap pakai:
  - `whatsapp-gateway-mcp` (TypeScript · `stdio`)
  - `fineract-core-mcp` (Python · `Streamable HTTP / SSE`)
  - `local-rust-builder-mcp` (TypeScript · `stdio`)

## Arsitektur Proyek

```text
.
├── server.ts                         # Server Express + middleware Vite dev & endpoint API
├── server/
│   └── agents.ts                     # Orkestrasi 5 agen & konsol komando via @google/genai
├── src/
│   ├── App.tsx                       # Layout utama & orkestrator pipeline client-side
│   ├── index.css                     # Tema Tailwind CSS v4 & warna syntax highlighting
│   ├── types.ts                      # Tipe TypeScript bersama (frontend & server)
│   ├── data/
│   │   └── presets.ts                # Metadata 5 agen & preset spesifikasi API
│   ├── utils/
│   │   └── exportProject.ts          # Helper bundling & unduh proyek (.md / .txt)
│   └── components/
│       ├── ConfigPanel.tsx           # Panel konfigurasi MCP Server (sisi kiri)
│       ├── PipelineStepper.tsx       # Visualisasi stepper real-time 5 agen (atas)
│       ├── AgentCommandConsole.tsx   # Konsol komando & patch langsung Agen AI (inline)
│       ├── AgentDetailView.tsx       # Tampilan detail terstruktur hasil tiap agen
│       ├── CodeExplorer.tsx          # File tree, code viewer, & kartu JSON client config
│       ├── CodeBlock.tsx             # Syntax highlighter aman berbasis lowlight + React JSX
│       ├── MarkdownView.tsx          # Renderer Markdown murni React
│       └── CopyButton.tsx            # Tombol salin clipboard dengan status umpan balik
├── index.html                        # Entry HTML & font Plus Jakarta Sans / JetBrains Mono
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Prasyarat & Variabel Lingkungan

- **Node.js** `>= 22` (direkomendasikan v22.x)
- **npm**
- **`GEMINI_API_KEY`** untuk memanggil Gemini API dari sisi server

Salin `.env.example` menjadi `.env` saat menjalankan secara lokal:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

> Semua panggilan ke Gemini API berjalan sepenuhnya di sisi server (`server.ts` & `server/agents.ts`). `GEMINI_API_KEY` tidak pernah dikirim ke browser.

## Menjalankan Aplikasi

Instal dependensi:

```bash
npm install
```

Jalankan server pengembangan (Express + Vite middleware pada port `3000`):

```bash
npm run dev
```

Perintah lainnya:

```bash
npm run lint     # Pengecekan tipe TypeScript (tsc --noEmit)
npm run build    # Build bundle frontend ke folder dist/
npm run start    # Menjalankan server produksi (node server.ts)
```

## Daftar Endpoint API Server

| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Pemeriksaan status server |
| `POST` | `/api/agents/architect` | Menjalankan Agen 1 (Arsitek Kapabilitas MCP) |
| `POST` | `/api/agents/schema` | Menjalankan Agen 2 (Perancang Skema Zod / Pydantic) |
| `POST` | `/api/agents/engineer` | Menjalankan Agen 3 (Generator Kode Server MCP) |
| `POST` | `/api/agents/security` | Menjalankan Agen 4 (Audit Keamanan & Hardening) |
| `POST` | `/api/agents/integration` | Menjalankan Agen 5 (Inspector, Config Client & README) |
| `POST` | `/api/builder-command` | Konsol Komando Agen AI (analisis, patch file & update konfigurasi) |

## Catatan Pengaturan Dev Server

Pada `server.ts`, Vite dijalankan dalam `middlewareMode: true` dengan `hmr: false` dan `ws: false` agar kompatibel dengan lingkungan proxy iframe tanpa memicu error koneksi WebSocket pada `@vite/client`.

## Lisensi

Proyek ini dirilis untuk keperluan pengembangan dan eksperimen pembangunan MCP Server kustom.
