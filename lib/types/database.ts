export type Database = {
  public: {
    Tables: {
      searches: {
        Row: {
          id: string
          query: string
          location: string
          results_count: number | null
          created_at: string
        }
        Insert: {
          id?: string
          query: string
          location: string
          results_count?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          query?: string
          location?: string
          results_count?: number | null
          created_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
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
        Insert: {
          id?: string
          search_id?: string | null
          place_id: string
          name: string
          address?: string | null
          phone?: string | null
          website?: string | null
          email?: string | null
          category?: string | null
          city?: string | null
          performance_score?: number | null
          performance_score_mobile?: number | null
          performance_grade?: string | null
          mobile_friendly?: boolean | null
          pagespeed_checked_at?: string | null
          email_generated?: string | null
          status?: string
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          search_id?: string | null
          place_id?: string
          name?: string
          address?: string | null
          phone?: string | null
          website?: string | null
          email?: string | null
          category?: string | null
          city?: string | null
          performance_score?: number | null
          performance_score_mobile?: number | null
          performance_grade?: string | null
          mobile_friendly?: boolean | null
          pagespeed_checked_at?: string | null
          email_generated?: string | null
          status?: string
          notes?: string | null
          created_at?: string
        }
        Relationships: []
      }
      email_logs: {
        Row: {
          id: string
          lead_id: string
          subject: string | null
          body: string | null
          recipient_email: string | null
          sent_at: string
        }
        Insert: {
          id?: string
          lead_id: string
          subject?: string | null
          body?: string | null
          recipient_email?: string | null
          sent_at?: string
        }
        Update: {
          id?: string
          lead_id?: string
          subject?: string | null
          body?: string | null
          recipient_email?: string | null
          sent_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}
