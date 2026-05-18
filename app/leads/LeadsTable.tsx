'use client'

import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import type { Lead } from '@/lib/types/lead'
import { GradeBadge } from '@/components/ui/GradeBadge'

interface Filters {
  status?: string
  grade?: string
  city?: string
  query?: string
}

interface Props {
  leads: Lead[]
  total: number
  page: number
  filters: Filters
}

const STATUS_LABELS: Record<string, string> = {
  new: 'Nowy',
  contacted: 'Skontaktowany',
  replied: 'Odpowiedział',
  won: 'Wygrany',
  lost: 'Przegrany',
}

const GRADES = ['A', 'B', 'C', 'F', 'N/A', 'error'] as const
const STATUSES = ['new', 'contacted', 'replied', 'won', 'lost'] as const

function buildExportUrl(filters: Filters): string {
  const sp = new URLSearchParams()
  if (filters.status) sp.set('status', filters.status)
  if (filters.grade) sp.set('grade', filters.grade)
  if (filters.city) sp.set('city', filters.city)
  if (filters.query) sp.set('query', filters.query)
  const qs = sp.toString()
  return `/api/leads/export${qs ? `?${qs}` : ''}`
}

export function LeadsTable({ leads, total, page, filters }: Props) {
  const router = useRouter()
  const pathname = usePathname()

  function applyFilter(key: string, value: string) {
    const sp = new URLSearchParams()
    if (filters.status && key !== 'status') sp.set('status', filters.status)
    if (filters.grade && key !== 'grade') sp.set('grade', filters.grade)
    if (filters.city && key !== 'city') sp.set('city', filters.city)
    if (filters.query && key !== 'query') sp.set('query', filters.query)
    if (value) sp.set(key, value)
    if (key !== 'page') sp.delete('page')
    router.push(`${pathname}?${sp.toString()}`)
  }

  const totalPages = Math.ceil(total / 50)

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Szukaj nazwy…"
          defaultValue={filters.query ?? ''}
          onKeyDown={(e) => {
            if (e.key === 'Enter') applyFilter('query', e.currentTarget.value)
          }}
          onBlur={(e) => applyFilter('query', e.currentTarget.value)}
          className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="text"
          placeholder="Miasto…"
          defaultValue={filters.city ?? ''}
          onKeyDown={(e) => {
            if (e.key === 'Enter') applyFilter('city', e.currentTarget.value)
          }}
          onBlur={(e) => applyFilter('city', e.currentTarget.value)}
          className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={filters.grade ?? ''}
          onChange={(e) => applyFilter('grade', e.target.value)}
          className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Wszystkie oceny</option>
          {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <select
          value={filters.status ?? ''}
          onChange={(e) => applyFilter('status', e.target.value)}
          className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Wszystkie statusy</option>
          {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <a
          href={buildExportUrl(filters)}
          className="ml-auto px-3 py-1.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 transition-colors whitespace-nowrap"
        >
          Eksportuj do Excel
        </a>
      </div>

      {/* Table */}
      {leads.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-400 text-sm">
          Brak leadów spełniających kryteria
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Firma</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 hidden sm:table-cell">Miasto</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Ocena</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 hidden md:table-cell">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {leads.map(lead => (
                <tr key={lead.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <Link href={`/leads/${lead.id}`} className="font-medium text-gray-900 hover:text-blue-600">
                      {lead.name}
                    </Link>
                    {lead.website && (
                      <p className="text-xs text-gray-400 truncate max-w-xs">{lead.website}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">{lead.city ?? '—'}</td>
                  <td className="px-4 py-3">
                    <GradeBadge grade={lead.performanceGrade} />
                  </td>
                  <td className="px-4 py-3 text-gray-500 hidden md:table-cell">
                    {STATUS_LABELS[lead.status] ?? lead.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>Strona {page} z {totalPages}</span>
          <div className="flex gap-2">
            {page > 1 && (
              <button
                onClick={() => applyFilter('page', String(page - 1))}
                className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
              >
                ← Poprzednia
              </button>
            )}
            {page < totalPages && (
              <button
                onClick={() => applyFilter('page', String(page + 1))}
                className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
              >
                Następna →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
