import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getSupabase } from '@/lib/supabase'
import { rowToLead, type EmailLog } from '@/lib/types/lead'
import { LeadDetailForm } from './LeadDetailForm'

interface RouteParams {
  params: Promise<{ id: string }>
}

export default async function LeadDetailPage({ params }: RouteParams) {
  const { id } = await params
  const supabase = getSupabase()

  const [leadResult, logsResult] = await Promise.all([
    supabase.from('leads').select('*').eq('id', id).single(),
    supabase
      .from('email_logs')
      .select('*')
      .eq('lead_id', id)
      .order('sent_at', { ascending: false }),
  ])

  if (leadResult.error || !leadResult.data) notFound()

  const lead = rowToLead(leadResult.data)
  const emailLogs: EmailLog[] = (logsResult.data ?? []).map(r => ({
    id: r.id,
    leadId: r.lead_id,
    subject: r.subject,
    body: r.body,
    recipientEmail: r.recipient_email,
    sentAt: r.sent_at,
  }))

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-6">
          <Link href="/leads" className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
            ← Powrót do listy
          </Link>
        </div>
        <LeadDetailForm lead={lead} emailLogs={emailLogs} />
      </div>
    </main>
  )
}
