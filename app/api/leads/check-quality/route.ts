import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { checkUrl } from '@/lib/pagespeed'
import { gradeFromScore } from '@/lib/utils/grading'
import { logger } from '@/lib/logger'
import { AppError } from '@/lib/errors'

const RATE_LIMIT_DELAY_MS = 1000
const CACHE_HOURS = 24

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

function sseChunk(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

export async function GET(req: NextRequest): Promise<Response> {
  const searchId = req.nextUrl.searchParams.get('searchId')

  if (!searchId) {
    return new Response(
      JSON.stringify({ data: null, error: { code: 'VALIDATION_ERROR', message: 'searchId jest wymagany' } }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const supabase = getSupabase()

        const { data: leads, error } = await supabase
          .from('leads')
          .select('id, website, performance_grade, pagespeed_checked_at')
          .eq('search_id', searchId)
          .order('created_at', { ascending: true })

        if (error) throw new AppError(error.message, 'DATABASE_ERROR')

        const allLeads = leads ?? []
        const total = allLeads.length

        controller.enqueue(sseChunk('progress', { total, processed: 0 }))

        if (!total) {
          controller.enqueue(sseChunk('done', { total: 0, processed: 0 }))
          controller.close()
          return
        }

        const cutoff = new Date(Date.now() - CACHE_HOURS * 3600 * 1000).toISOString()
        let processed = 0

        for (const lead of allLeads) {
          if (!lead.website) {
            await supabase
              .from('leads')
              .update({ performance_grade: 'N/A', pagespeed_checked_at: new Date().toISOString() })
              .eq('id', lead.id)

            controller.enqueue(sseChunk('result', { id: lead.id, grade: 'N/A', score: null }))
          } else if (lead.pagespeed_checked_at && lead.pagespeed_checked_at > cutoff) {
            controller.enqueue(sseChunk('result', {
              id: lead.id,
              grade: lead.performance_grade,
              score: null,
              cached: true,
            }))
          } else {
            try {
              const result = await checkUrl(lead.website)
              const grade = gradeFromScore(result.score, true)

              await supabase
                .from('leads')
                .update({
                  performance_score: result.score,
                  performance_grade: grade,
                  mobile_friendly: result.mobileFriendly,
                  pagespeed_checked_at: new Date().toISOString(),
                })
                .eq('id', lead.id)

              controller.enqueue(sseChunk('result', { id: lead.id, grade, score: result.score }))
            } catch (err) {
              logger.warn({ leadId: lead.id, url: lead.website, err }, 'PageSpeed check failed for lead')

              await supabase
                .from('leads')
                .update({
                  performance_grade: 'error',
                  pagespeed_checked_at: new Date().toISOString(),
                })
                .eq('id', lead.id)

              controller.enqueue(sseChunk('result', { id: lead.id, grade: 'error', score: null }))
            }

            await sleep(RATE_LIMIT_DELAY_MS)
          }

          processed++
          controller.enqueue(sseChunk('progress', { total, processed }))
        }

        controller.enqueue(sseChunk('done', { total, processed }))
        controller.close()
      } catch (err) {
        logger.error({ err }, 'SSE check-quality fatal error')
        try {
          controller.enqueue(
            sseChunk('error', { message: err instanceof Error ? err.message : String(err) })
          )
          controller.close()
        } catch {
          // controller already closed
        }
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}
