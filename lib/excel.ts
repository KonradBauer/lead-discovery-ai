import ExcelJS from 'exceljs'
import type { Lead } from '@/lib/types/lead'
import { gradeLabel } from '@/lib/utils/grading'

interface ColumnDef {
  header: string
  key: string
  width: number
}

const COLUMNS: ColumnDef[] = [
  { header: 'Nazwa', key: 'name', width: 30 },
  { header: 'Adres', key: 'address', width: 35 },
  { header: 'Miasto', key: 'city', width: 15 },
  { header: 'Branża', key: 'category', width: 20 },
  { header: 'Telefon', key: 'phone', width: 18 },
  { header: 'Email', key: 'email', width: 25 },
  { header: 'Strona', key: 'website', width: 35 },
  { header: 'Grade', key: 'grade', width: 18 },
  { header: 'Score', key: 'score', width: 10 },
  { header: 'Status', key: 'status', width: 15 },
  { header: 'Notatki', key: 'notes', width: 30 },
  { header: 'Data dodania', key: 'createdAt', width: 20 },
]

export async function buildExcel(leads: Lead[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Leady')

  sheet.columns = COLUMNS

  const headerRow = sheet.getRow(1)
  headerRow.font = { bold: true }
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE8F0FE' },
  }

  for (const lead of leads) {
    sheet.addRow({
      name: lead.name,
      address: lead.address ?? '',
      city: lead.city ?? '',
      category: lead.category ?? '',
      phone: lead.phone ?? '',
      email: lead.email ?? '',
      website: lead.website ?? '',
      grade: lead.performanceGrade
        ? `${lead.performanceGrade} — ${gradeLabel(lead.performanceGrade)}`
        : '',
      score: lead.performanceScore ?? '',
      status: lead.status,
      notes: lead.notes ?? '',
      createdAt: new Date(lead.createdAt).toLocaleDateString('pl-PL'),
    })
  }

  return workbook.xlsx.writeBuffer() as unknown as Promise<Buffer>
}
