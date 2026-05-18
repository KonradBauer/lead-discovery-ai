import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'

export interface SendOptions {
  to: string
  subject: string
  text: string
}

let _transporter: Transporter | null = null

export function _resetTransporter(): void { _transporter = null }

function getTransporter(): Transporter {
  if (_transporter) return _transporter

  const user = process.env.GMAIL_USER
  const pass = process.env.GMAIL_APP_PASSWORD
  if (!user || !pass) {
    throw new AppError('Missing GMAIL_USER or GMAIL_APP_PASSWORD', 'CONFIG_ERROR')
  }

  _transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: { user, pass },
  })

  return _transporter
}

export async function send(options: SendOptions): Promise<void> {
  const transporter = getTransporter()
  const from = process.env.GMAIL_USER ?? ''

  try {
    await transporter.sendMail({
      from: `Lead Finder <${from}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
    })
    logger.info({ toDomain: options.to.split('@')[1], subject: options.subject }, 'Email sent via SMTP')
  } catch (err) {
    throw new AppError(`SMTP error: ${String(err)}`, 'SMTP_ERROR')
  }
}
