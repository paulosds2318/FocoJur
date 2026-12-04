import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['pg', 'pg-boss', 'exceljs'],
  poweredByHeader: false,
  // cabeçalhos de segurança em todas as rotas (sem CSP rígida: o Next injeta scripts próprios; frame-ancestors e o resto já fecham o essencial)
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      ],
    }];
  },
  // a tela Andamentos virou Alertas: links e favoritos antigos continuam funcionando
  async redirects() {
    return [{ source: '/andamentos', destination: '/publicacoes', permanent: true }, { source: '/alertas', destination: '/publicacoes', permanent: true }];
  },
};

export default config;
