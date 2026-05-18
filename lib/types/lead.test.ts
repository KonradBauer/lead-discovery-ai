import { describe, it, expect } from 'vitest'
import { gradeFromScore, gradeLabel } from '@/lib/utils/grading'
import { leadStatusSchema, performanceGradeSchema, updateLeadSchema } from '@/lib/validators/lead'

describe('gradeFromScore', () => {
  describe('with website', () => {
    it('returns A for score >= 90', () => {
      expect(gradeFromScore(95, true)).toBe('A')
      expect(gradeFromScore(90, true)).toBe('A')
    })

    it('returns B for score 70-89', () => {
      expect(gradeFromScore(72, true)).toBe('B')
      expect(gradeFromScore(70, true)).toBe('B')
    })

    it('returns C for score 50-69', () => {
      expect(gradeFromScore(55, true)).toBe('C')
      expect(gradeFromScore(50, true)).toBe('C')
    })

    it('returns F for score < 50', () => {
      expect(gradeFromScore(45, true)).toBe('F')
      expect(gradeFromScore(0, true)).toBe('F')
    })

    it('returns error when PageSpeed failed (null score)', () => {
      expect(gradeFromScore(null, true)).toBe('error')
    })
  })

  describe('without website', () => {
    it('returns N/A regardless of score', () => {
      expect(gradeFromScore(null, false)).toBe('N/A')
      expect(gradeFromScore(95, false)).toBe('N/A')
    })
  })
})

describe('gradeLabel', () => {
  it('returns Polish label for each grade', () => {
    expect(gradeLabel('A')).toBe('Doskonała')
    expect(gradeLabel('F')).toBe('Słaba')
    expect(gradeLabel('N/A')).toBe('Brak strony')
    expect(gradeLabel('error')).toBe('Błąd sprawdzania')
  })
})

describe('leadStatusSchema', () => {
  it('rejects invalid status', () => {
    expect(() => leadStatusSchema.parse('invalid_value')).toThrow()
  })

  it('accepts all valid statuses', () => {
    const statuses = ['new', 'contacted', 'replied', 'won', 'lost'] as const
    for (const s of statuses) {
      expect(leadStatusSchema.parse(s)).toBe(s)
    }
  })
})

describe('performanceGradeSchema', () => {
  it('rejects invalid grade', () => {
    expect(() => performanceGradeSchema.parse('Z')).toThrow()
  })

  it('accepts N/A grade', () => {
    expect(performanceGradeSchema.parse('N/A')).toBe('N/A')
  })
})

describe('updateLeadSchema', () => {
  it('accepts website: null (email null)', () => {
    const result = updateLeadSchema.parse({ email: null })
    expect(result.email).toBeNull()
  })

  it('rejects invalid email format', () => {
    expect(() => updateLeadSchema.parse({ email: 'not-an-email' })).toThrow()
  })

  it('accepts valid email', () => {
    const result = updateLeadSchema.parse({ email: 'firma@example.pl' })
    expect(result.email).toBe('firma@example.pl')
  })

  it('accepts partial update with just status', () => {
    const result = updateLeadSchema.parse({ status: 'contacted' })
    expect(result.status).toBe('contacted')
    expect(result.email).toBeUndefined()
  })

  it('accepts empty object (no-op update)', () => {
    const result = updateLeadSchema.parse({})
    expect(result).toEqual({})
  })
})
