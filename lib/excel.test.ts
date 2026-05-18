import { describe, it, expect } from 'vitest'
import ExcelJS from 'exceljs'
import { buildExcel } from '@/lib/excel'
import type { Lead } from '@/lib/types/lead'

const mockLead: Lead = {
  id: 'lead-1',
  searchId: null,
  placeId: 'place-1',
  name: 'Elektryka Nowak',
  address: 'ul. Polna 1',
  phone: '+48 500 000 001',
  website: 'https://nowak.pl',
  email: 'kontakt@nowak.pl',
  category: 'electrician',
  city: 'Poznań',
  performanceScore: 30,
  performanceScoreMobile: null,
  performanceGrade: 'F',
  mobileFriendly: false,
  pagespeedCheckedAt: null,
  emailGenerated: null,
  status: 'new',
  notes: 'Stara strona',
  createdAt: '2026-05-18T00:00:00Z',
}

describe('buildExcel', () => {
  it('returns non-empty Buffer', async () => {
    const buf = await buildExcel([mockLead])
    expect(buf.byteLength).toBeGreaterThan(0)
  })

  it('creates worksheet with correct column headers', async () => {
    const buf = await buildExcel([mockLead])
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf as unknown as ArrayBuffer)

    const sheet = wb.worksheets[0]
    const headers = sheet.getRow(1).values as string[]

    expect(headers).toContain('Nazwa')
    expect(headers).toContain('Strona')
    expect(headers).toContain('Grade')
    expect(headers).toContain('Status')
    expect(headers).toContain('Email')
  })

  it('writes lead data into rows', async () => {
    const buf = await buildExcel([mockLead])
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf as unknown as ArrayBuffer)

    const sheet = wb.worksheets[0]
    // Row 1 = headers, Row 2 = first lead
    expect(sheet.rowCount).toBe(2)

    const dataRow = sheet.getRow(2).values as unknown[]
    expect(dataRow).toContain('Elektryka Nowak')
    expect(dataRow).toContain('kontakt@nowak.pl')
  })

  it('includes only passed leads in the sheet', async () => {
    const leadF = { ...mockLead, id: 'lead-f', name: 'Firma F', performanceGrade: 'F' as const }
    const buf = await buildExcel([leadF])
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf as unknown as ArrayBuffer)

    const sheet = wb.worksheets[0]
    expect(sheet.rowCount).toBe(2)

    const gradeCell = sheet.getRow(2).values as string[]
    const gradeVal = gradeCell.find(v => typeof v === 'string' && v.startsWith('F'))
    expect(gradeVal).toBeDefined()
  })
})
