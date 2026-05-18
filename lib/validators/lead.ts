import { z } from 'zod'

export const leadStatusSchema = z.enum(['new', 'contacted', 'replied', 'won', 'lost'])

export const performanceGradeSchema = z.enum(['A', 'B', 'C', 'F', 'N/A', 'error'])

export const updateLeadSchema = z.object({
  status: leadStatusSchema.optional(),
  notes: z.string().nullable().optional(),
  email: z.string().email('Nieprawidłowy adres email').nullable().optional(),
  email_generated: z.string().nullable().optional(),
})

export type UpdateLeadInput = z.infer<typeof updateLeadSchema>

export const searchRequestSchema = z.object({
  query: z.string().min(2, 'Branża musi mieć minimum 2 znaki').max(100),
  location: z.string().min(2, 'Miasto musi mieć minimum 2 znaki').max(100),
})

export type SearchRequest = z.infer<typeof searchRequestSchema>
