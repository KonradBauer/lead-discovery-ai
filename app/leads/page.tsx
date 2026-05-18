import Link from 'next/link'
import { getSupabase } from '@/lib/supabase'
import { rowToLead } from '@/lib/types/lead'
import { LeadsTable } from './LeadsTable'

interface SearchParams {
  status?: string
  grade?: string
  city?: string
  query?: string
  page?: string
}

const PAGE_SIZE = 50

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const page = Math.max(1, parseInt(params.page ?? '1', 10))
  const offset = (page - 1) * PAGE_SIZE

  const supabase = getSupabase()
  let q = supabase
    .from('leads')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1)

  if (params.status) q = q.eq('status', params.status)
  if (params.grade) q = q.eq('performance_grade', params.grade)
  if (params.city) q = q.ilike('city', `%${params.city}%`)
  if (params.query) q = q.ilike('name', `%${params.query}%`)

  const { data, count } = await q
  const leads = (data ?? []).map(rowToLead)

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Leady</h1>
            <p className="text-sm text-gray-500 mt-1">{count ?? 0} firm łącznie</p>
          </div>
          <Link
            href="/search"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            + Nowe wyszukiwanie
          </Link>
        </div>

        <LeadsTable
          leads={leads}
          total={count ?? 0}
          page={page}
          filters={params}
        />
      </div>
    </main>
  )
}
