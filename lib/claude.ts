import Anthropic from '@anthropic-ai/sdk'
import type { Lead } from '@/lib/types/lead'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'

export interface GeneratedEmail {
  subject: string
  body: string
}

export function parseEmailGenerated(raw: string | null): GeneratedEmail | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { subject?: unknown; body?: unknown }
    if (typeof parsed.subject === 'string' && typeof parsed.body === 'string') {
      return { subject: parsed.subject, body: parsed.body }
    }
    return null
  } catch { return null }
}

function getClient(): Anthropic {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) throw new AppError('Missing ANTHROPIC_API_KEY', 'CONFIG_ERROR')
  return new Anthropic({ apiKey: key })
}

export function buildPrompt(lead: Lead): string {
  const websiteInfo = lead.website
    ? `Strona internetowa: ${lead.website} (PageSpeed score: ${lead.performanceScore ?? 'nieznany'}/100)`
    : 'firma nie ma strony internetowej'

  return `Jesteś web developerem piszącym cold email do polskiej firmy. Napisz krótki, spersonalizowany email ofertowy.

Dane firmy:
- Nazwa: ${lead.name}
- Branża: ${lead.category ?? 'nieznana'}
- Miasto: ${lead.city ?? 'nieznane'}
- ${websiteInfo}

Zasady:
- Maksymalnie 3 krótkie akapity, 150 słów łącznie
- Konkretna wartość dla tej firmy
- Naturalne polskie, bez korporacyjnego żargonu
- Zakończ krótkim call-to-action

Odpowiedz TYLKO w formacie JSON bez żadnego dodatkowego tekstu:
{"subject": "temat emaila", "body": "treść emaila"}`
}

export async function generateColdEmail(lead: Lead): Promise<GeneratedEmail> {
  const client = getClient()

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 400,
      messages: [{ role: 'user', content: buildPrompt(lead) }],
    })

    const block = message.content[0]
    const text = block.type === 'text' ? block.text : null
    if (!text) throw new AppError('Empty response from Claude', 'CLAUDE_API_ERROR')

    const parsed = JSON.parse(text) as { subject?: unknown; body?: unknown }
    if (typeof parsed.subject !== 'string' || typeof parsed.body !== 'string') {
      throw new AppError('Claude returned invalid JSON structure', 'CLAUDE_API_ERROR')
    }

    logger.info({ leadId: lead.id }, 'Cold email generated')
    return { subject: parsed.subject, body: parsed.body }
  } catch (err) {
    if (err instanceof AppError) throw err
    if (err instanceof SyntaxError) {
      throw new AppError('Claude returned non-JSON response', 'CLAUDE_API_ERROR')
    }
    throw new AppError(`Claude API error: ${String(err)}`, 'CLAUDE_API_ERROR')
  }
}
