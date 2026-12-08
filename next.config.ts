import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Gera .next/standalone, a saída que o Dockerfile copia para a imagem.
  output: 'standalone',
  poweredByHeader: false,
}

export default nextConfig
