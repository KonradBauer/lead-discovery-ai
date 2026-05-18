import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'

export interface PageSpeedResult {
  score: number | null
  mobileFriendly: boolean | null
}

interface PageSpeedApiResponse {
  lighthouseResult?: {
    categories?: {
      performance?: {
        score?: number
      }
    }
  }
  loadingExperience?: {
    overall_category?: string
  }
}

const PAGESPEED_URL = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
const TIMEOUT_MS = 10_000

function getApiKey(): string {
  const key = process.env.GOOGLE_PAGESPEED_API_KEY
  if (!key) throw new AppError('Missing GOOGLE_PAGESPEED_API_KEY', 'CONFIG_ERROR')
  return key
}

export async function checkUrl(
  url: string,
  strategy: 'mobile' | 'desktop' = 'mobile'
): Promise<PageSpeedResult> {
  const key = getApiKey()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const apiUrl = new URL(PAGESPEED_URL)
    apiUrl.searchParams.set('url', url)
    apiUrl.searchParams.set('strategy', strategy)
    apiUrl.searchParams.set('category', 'performance')
    apiUrl.searchParams.set('key', key)

    const res = await fetch(apiUrl.toString(), { signal: controller.signal })

    if (!res.ok) {
      throw new AppError(`PageSpeed API HTTP ${res.status}`, 'PAGESPEED_API_ERROR')
    }

    const data = (await res.json()) as PageSpeedApiResponse
    const rawScore = data.lighthouseResult?.categories?.performance?.score
    const score = rawScore != null ? Math.round(rawScore * 100) : null
    const mobileFriendly =
      strategy === 'mobile'
        ? (data.loadingExperience?.overall_category ?? null) !== 'SLOW'
        : null

    return { score, mobileFriendly }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      logger.warn({ url }, 'PageSpeed timeout')
      return { score: null, mobileFriendly: null }
    }
    if (err instanceof AppError) throw err
    throw new AppError(`PageSpeed check failed: ${String(err)}`, 'PAGESPEED_API_ERROR')
  } finally {
    clearTimeout(timer)
  }
}
