export type PerformanceGrade = 'A' | 'B' | 'C' | 'F' | 'N/A' | 'error'

export type LeadStatus = 'new' | 'contacted' | 'replied' | 'won' | 'lost'

export interface Lead {
  id: string
  searchId: string | null
  placeId: string
  name: string
  address: string | null
  phone: string | null
  website: string | null
  email: string | null
  category: string | null
  city: string | null
  performanceScore: number | null
  performanceScoreMobile: number | null
  performanceGrade: PerformanceGrade | null
  mobileFriendly: boolean | null
  pagespeedCheckedAt: string | null
  emailGenerated: string | null
  status: LeadStatus
  notes: string | null
  createdAt: string
}

export interface EmailLog {
  id: string
  leadId: string
  subject: string | null
  body: string | null
  recipientEmail: string | null
  sentAt: string
}

export interface LeadRow {
  id: string
  search_id: string | null
  place_id: string
  name: string
  address: string | null
  phone: string | null
  website: string | null
  email: string | null
  category: string | null
  city: string | null
  performance_score: number | null
  performance_score_mobile: number | null
  performance_grade: string | null
  mobile_friendly: boolean | null
  pagespeed_checked_at: string | null
  email_generated: string | null
  status: string
  notes: string | null
  created_at: string
}

export function rowToLead(row: LeadRow): Lead {
  return {
    id: row.id,
    searchId: row.search_id,
    placeId: row.place_id,
    name: row.name,
    address: row.address,
    phone: row.phone,
    website: row.website,
    email: row.email,
    category: row.category,
    city: row.city,
    performanceScore: row.performance_score,
    performanceScoreMobile: row.performance_score_mobile,
    performanceGrade: row.performance_grade as PerformanceGrade | null,
    mobileFriendly: row.mobile_friendly,
    pagespeedCheckedAt: row.pagespeed_checked_at,
    emailGenerated: row.email_generated,
    status: row.status as LeadStatus,
    notes: row.notes,
    createdAt: row.created_at,
  }
}
