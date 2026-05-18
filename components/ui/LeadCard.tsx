import Link from 'next/link'
import type { PerformanceGrade } from '@/lib/types/lead'
import { GradeBadge } from './GradeBadge'

export interface LeadCardData {
  id: string
  name: string
  website: string | null
  address: string | null
  phone: string | null
  city: string | null
  category: string | null
  status: string
  grade: PerformanceGrade | null
}

interface LeadCardProps {
  lead: LeadCardData
}

const STATUS_LABELS: Record<string, string> = {
  new: 'Nowy',
  contacted: 'Skontaktowany',
  replied: 'Odpowiedział',
  won: 'Wygrany',
  lost: 'Przegrany',
}

export function LeadCard({ lead }: LeadCardProps) {
  return (
    <Link
      href={`/leads/${lead.id}`}
      className="block bg-white rounded-lg border border-gray-200 p-4 hover:border-blue-300 hover:shadow-sm transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-gray-900 truncate">{lead.name}</p>
          {lead.city && (
            <p className="text-sm text-gray-500 mt-0.5">{lead.city}</p>
          )}
          {lead.website ? (
            <p className="text-xs text-blue-600 truncate mt-1">{lead.website}</p>
          ) : (
            <p className="text-xs text-gray-400 mt-1">Brak strony www</p>
          )}
          {lead.phone && (
            <p className="text-xs text-gray-500 mt-0.5">{lead.phone}</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <GradeBadge grade={lead.grade} />
          <span className="text-xs text-gray-400">{STATUS_LABELS[lead.status] ?? lead.status}</span>
        </div>
      </div>
    </Link>
  )
}
