export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SukaKetemu API',
    version: '1.0.0',
    description:
      'REST API SukaKetemu (Smart Lost and Found UIN Sunan Kalijaga). Autentikasi memakai cookie HttpOnly `skt_sid` (aktifkan `credentials: include`).',
  },
  servers: [
    { url: '/sukaketemu/api', description: 'Prefix Portal My-SUKA & Lokal' },
    { url: '/api', description: 'Direct / Proxy Rewrite' },
  ],
  tags: [
    { name: 'Health', description: 'Status server & database' },
    { name: 'Auth & SSO', description: 'SSO My-SUKA v1.1 & login lokal operasional' },
    { name: 'Locations', description: 'Hierarki Gedung/Lantai/Ruangan, Pos Satpam & QR Checkpoint' },
    { name: 'Reports', description: 'Pelaporan barang temuan/hilang, Visual Masking & AI Top-5 Matches' },
    { name: 'Claims & Handover', description: 'Pengajuan klaim, verifikasi ciri khas & serah terima QR/OTP' },
    { name: 'Analytics', description: 'Statistik sebaran titik rawan kehilangan (Admin/Satpam)' },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'skt_sid',
        description: 'Cookie sesi HttpOnly dari login SSO My-SUKA atau /auth/local-login',
      },
    },
    schemas: {
      ReportType: { type: 'string', enum: ['FOUND', 'LOST'] },
      ItemCategory: {
        type: 'string',
        enum: [
          'ELEKTRONIK',
          'DOKUMEN_KTM',
          'TAS_DOMPET',
          'AKSESORIS_PRIBADI',
          'BOTOL_MINUM',
          'PERLENGKAPAN_IBADAH',
          'LAINNYA',
        ],
      },
      CustodyStatus: { type: 'string', enum: ['DITITIPKAN_POS', 'DIBAWA_PENEMU'] },
      ReportStatus: {
        type: 'string',
        enum: ['OPEN', 'IN_VERIFICATION', 'READY_FOR_HANDOVER', 'SELESAI'],
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          error: { type: 'string' },
          error_description: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek kesehatan API & koneksi PostgreSQL',
        responses: {
          '200': { description: 'Server & DB terhubung' },
          '503': { description: 'Database terputus' },
        },
      },
    },
    '/auth/sso/login': {
      get: {
        tags: ['Auth & SSO'],
        summary: 'Mulai login SSO My-SUKA (buka via navigasi browser, bukan fetch)',
        parameters: [
          {
            name: 'return_to',
            in: 'query',
            required: false,
            schema: { type: 'string', example: '/sukaketemu/dashboard' },
          },
        ],
        responses: { '302': { description: 'Redirect ke /api/sso/launch di My-SUKA' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth & SSO'],
        summary: 'Profil user login, authSource, dan kebijakan idle timeout',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': { description: 'Profil & metadata sesi' },
          '401': { description: 'Belum login / sesi berakhir' },
        },
      },
    },
    '/auth/local-login': {
      post: {
        tags: ['Auth & SSO'],
        summary: 'Login lokal khusus akun operasional SATPAM & ADMIN',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 6 },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Login lokal berhasil (set cookie skt_sid)' },
          '401': { description: 'Kredensial tidak valid' },
        },
      },
    },
    '/auth/local-logout': {
      post: {
        tags: ['Auth & SSO'],
        summary: 'Logout khusus sesi lokal (sesi My-SUKA ditolak dengan 403)',
        security: [{ cookieAuth: [] }],
        responses: {
          '200': { description: 'Sesi lokal berakhir' },
          '403': { description: 'Sesi My-SUKA wajib memakai Kembali ke My-SUKA' },
        },
      },
    },
    '/auth/backchannel-logout': {
      post: {
        tags: ['Auth & SSO'],
        summary: 'Endpoint server-to-server global logout dari My-SUKA IdP',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { logout_token: { type: 'string' } },
              },
            },
          },
        },
        responses: { '200': { description: 'Sesi SSO terkait dicabut' } },
      },
    },
    '/locations/hierarchy': {
      get: {
        tags: ['Locations'],
        summary: 'Hierarki Gedung -> Lantai -> Ruangan / Pos Satpam',
        responses: { '200': { description: 'Pohon lokasi kampus' } },
      },
    },
    '/locations/security-posts': {
      get: {
        tags: ['Locations'],
        summary: 'Daftar Pos Satpam (isSecurity: true)',
        responses: { '200': { description: 'Daftar Pos Satpam' } },
      },
    },
    '/locations/qr/{token}': {
      get: {
        tags: ['Locations'],
        summary: 'Resolve detail ruangan dari token stiker QR Checkpoint',
        parameters: [
          { name: 'token', in: 'path', required: true, schema: { type: 'string', example: 'LOC-001' } },
        ],
        responses: {
          '200': { description: 'Detail lokasi ditemukan' },
          '404': { description: 'QR tidak terdaftar' },
        },
      },
    },
    '/locations/buildings': {
      post: {
        tags: ['Locations'],
        summary: 'Tambah gedung baru (Khusus ADMIN)',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['code', 'name'],
                properties: { code: { type: 'string' }, name: { type: 'string' } },
              },
            },
          },
        },
        responses: { '201': { description: 'Gedung dibuat' }, '403': { description: 'Bukan ADMIN' } },
      },
    },
    '/locations/floors': {
      post: {
        tags: ['Locations'],
        summary: 'Tambah lantai baru (Khusus ADMIN)',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['buildingId', 'number'],
                properties: { buildingId: { type: 'string', format: 'uuid' }, number: { type: 'integer' } },
              },
            },
          },
        },
        responses: { '201': { description: 'Lantai dibuat' } },
      },
    },
    '/locations/rooms': {
      post: {
        tags: ['Locations'],
        summary: 'Tambah ruangan / Pos Satpam + generate QR token (Khusus ADMIN)',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['floorId', 'name'],
                properties: {
                  floorId: { type: 'string', format: 'uuid' },
                  name: { type: 'string' },
                  isSecurity: { type: 'boolean', default: false },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Ruangan & QR token dibuat' } },
      },
    },
    '/reports': {
      post: {
        tags: ['Reports'],
        summary: 'Buat laporan barang temuan (FOUND) atau hilang (LOST)',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['type', 'category', 'title', 'roomId'],
                properties: {
                  type: { $ref: '#/components/schemas/ReportType' },
                  category: { $ref: '#/components/schemas/ItemCategory' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  incidentTime: { type: 'string', format: 'date-time' },
                  roomId: { type: 'string', format: 'uuid' },
                  image: { type: 'string', format: 'binary', description: 'Maks 1.5 MB' },
                  custodyStatus: { $ref: '#/components/schemas/CustodyStatus' },
                  custodyRoomId: { type: 'string', format: 'uuid' },
                  finderContact: { type: 'string' },
                  secretFeatureQuestion: { type: 'string' },
                  secretFeatureAnswer: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Laporan disimpan + Top-5 Matches (atau PENDING_VECTOR jika AI timeout)' },
          '413': { description: 'Foto melebihi 1.5 MB' },
        },
      },
      get: {
        tags: ['Reports'],
        summary: 'Katalog publik laporan barang dengan filter & nama pelapor tersamarkan',
        parameters: [
          { name: 'type', in: 'query', schema: { $ref: '#/components/schemas/ReportType' } },
          { name: 'category', in: 'query', schema: { $ref: '#/components/schemas/ItemCategory' } },
          { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/ReportStatus' } },
          { name: 'custodyStatus', in: 'query', schema: { $ref: '#/components/schemas/CustodyStatus' } },
          { name: 'buildingId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 30 } },
          { name: 'offset', in: 'query', schema: { type: 'integer', default: 0 } },
        ],
        responses: { '200': { description: 'Daftar laporan publik' } },
      },
    },
    '/reports/mine': {
      get: {
        tags: ['Reports'],
        summary: 'Daftar laporan milik user login',
        security: [{ cookieAuth: [] }],
        responses: { '200': { description: 'Daftar laporan pribadi' } },
      },
    },
    '/reports/{id}': {
      get: {
        tags: ['Reports'],
        summary: 'Detail laporan (finderContact hanya terbuka jika terotorisasi)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Detail laporan' }, '404': { description: 'Tidak ditemukan' } },
      },
    },
    '/reports/{id}/matches': {
      get: {
        tags: ['Reports'],
        summary: 'Rekomendasi Top-5 Matches berbasis kemiripan vektor, lokasi & waktu',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Top-5 Matches' } },
      },
    },
    '/reports/{id}/private-image': {
      get: {
        tags: ['Reports'],
        summary: 'Signed URL 15 menit foto asli (Pelapor, Satpam, Admin, atau klaim VERIFIED)',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Signed URL sementara' },
          '403': { description: 'Tidak berwenang' },
        },
      },
    },
    '/reports/retry-pending-vectors': {
      post: {
        tags: ['Reports'],
        summary: 'Proses ulang embedding laporan berstatus PENDING_VECTOR (Khusus ADMIN)',
        security: [{ cookieAuth: [] }],
        responses: { '200': { description: 'Ringkasan pemrosesan ulang' } },
      },
    },
    '/reports/{reportId}/claims': {
      post: {
        tags: ['Claims & Handover'],
        summary: 'Ajukan klaim dengan deskripsi ciri khas barang',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'reportId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['challengeAnswer'],
                properties: { challengeAnswer: { type: 'string', minLength: 5 } },
              },
            },
          },
        },
        responses: { '201': { description: 'Klaim dibuat (PENDING)' } },
      },
      get: {
        tags: ['Claims & Handover'],
        summary: 'Lihat daftar klaim masuk pada laporan (Penemu, Satpam, atau Admin)',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'reportId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Daftar klaim laporan' } },
      },
    },
    '/claims/mine': {
      get: {
        tags: ['Claims & Handover'],
        summary: 'Daftar klaim yang diajukan user login',
        security: [{ cookieAuth: [] }],
        responses: { '200': { description: 'Daftar klaim pemohon' } },
      },
    },
    '/claims/{id}/verify': {
      patch: {
        tags: ['Claims & Handover'],
        summary: 'Setujui atau tolak klaim (Penemu/Satpam/Admin) -> terbitkan QR + OTP 5 menit',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['decision'],
                properties: { decision: { type: 'string', enum: ['APPROVE', 'REJECT'] } },
              },
            },
          },
        },
        responses: { '200': { description: 'Klaim diverifikasi' } },
      },
    },
    '/claims/{id}/ticket': {
      get: {
        tags: ['Claims & Handover'],
        summary: 'Ambil Kode QR & OTP 6-digit aktif (Khusus pemohon klaim VERIFIED)',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Detail tiket QR + OTP' } },
      },
    },
    '/claims/{id}/otp/refresh': {
      post: {
        tags: ['Claims & Handover'],
        summary: 'Buat ulang OTP 6-digit baru (TTL 5 menit) jika kedaluwarsa',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'OTP baru diterbitkan' } },
      },
    },
    '/claims/handover/verify': {
      post: {
        tags: ['Claims & Handover'],
        summary: 'Validasi scan QR + OTP 6-digit oleh Satpam/Penemu -> Report SELESAI',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['otp'],
                properties: {
                  qrTicketToken: { type: 'string' },
                  claimId: { type: 'string', format: 'uuid' },
                  otp: { type: 'string', pattern: '^\\d{6}$' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Serah terima selesai' }, '400': { description: 'OTP salah/kedaluwarsa' } },
      },
    },
    '/analytics/hotspots': {
      get: {
        tags: ['Analytics'],
        summary: 'Statistik titik rawan kehilangan per gedung, ruangan & kategori (ADMIN/SATPAM)',
        security: [{ cookieAuth: [] }],
        responses: { '200': { description: 'Data analitik hotspot' } },
      },
    },
  },
} as const;

export const swaggerDocsHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SukaKetemu API — Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #fafafa; }
    .topbar { display: none; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function () {
      var specUrl = window.location.pathname.replace(/\\/docs\\/?$/, '/openapi.json');
      SwaggerUIBundle({
        url: specUrl,
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        requestInterceptor: function (req) {
          req.credentials = 'include';
          return req;
        }
      });
    };
  </script>
</body>
</html>`;
