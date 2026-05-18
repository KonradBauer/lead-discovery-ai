import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  serverExternalPackages: ['pino', 'nodemailer', 'exceljs'],
}

export default nextConfig
