import { isoMs } from '@/shared/domain/dates'
import { downloadBlob } from '@/shared/lib/download'
import { overlapMinutes } from '@/shared/domain/shifts'
import type { Period } from '@/shared/domain/dates'
import type { CalendarEvent, ServiceEntry, Shift } from '@/shared/db/types'

export interface ExportRow {
  date: string
  time: string
  service: string
  patient: string
  quantity: number
}

function inPeriod(iso: string, period: Period) {
  const at = isoMs(iso)
  return at >= period.startMs && at < period.endMs
}

export function rowsForPeriod(entries: ServiceEntry[], names: Map<string, string>, period: Period): ExportRow[] {
  return entries
    .filter(entry => inPeriod(entry.performedAt, period))
    .sort((a, b) => isoMs(a.performedAt) - isoMs(b.performedAt))
    .map((entry) => {
      const moment = new Date(entry.performedAt)
      return {
        date: moment.toLocaleDateString('ru-RU'),
        time: moment.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
        service: names.get(entry.serviceTypeId) ?? 'Услуга',
        patient: entry.patientLastName,
        quantity: entry.quantity,
      }
    })
}

export function downloadCsv(rows: ExportRow[], filename: string) {
  const header = [
    'Дата',
    'Время',
    'Услуга',
    'Пациент',
    'Количество',
  ]
  const lines = [
    header,
    ...rows.map(row => [
      row.date,
      row.time,
      row.service,
      row.patient,
      String(row.quantity),
    ]),
  ]
  const csv = `\uFEFF${lines.map(line => line.map(cell => `"${cell.replaceAll('"', '""')}"`).join(';')).join('\n')}`
  downloadBlob(filename, new Blob([csv], { type: 'text/csv;charset=utf-8' }))
}

export async function downloadXlsx(input: {
  rows: ExportRow[]
  shifts: Shift[]
  events: CalendarEvent[]
  period: Period
  filename: string
}) {
  const excel = await import('exceljs')
  const workbook = new excel.Workbook()
  const services = workbook.addWorksheet('Услуги')
  services.columns = [
    { header: 'Дата', key: 'date', width: 14 },
    { header: 'Время', key: 'time', width: 10 },
    { header: 'Услуга', key: 'service', width: 22 },
    { header: 'Пациент', key: 'patient', width: 22 },
    { header: 'Количество', key: 'quantity', width: 14 },
  ]
  services.addRows(input.rows)
  const shiftSheet = workbook.addWorksheet('Смены')
  shiftSheet.columns = [
    { header: 'Название', key: 'title', width: 24 },
    { header: 'Начало', key: 'start', width: 22 },
    { header: 'Конец', key: 'end', width: 22 },
    { header: 'Часы', key: 'hours', width: 10 },
  ]
  for (const shift of input.shifts) {
    const minutes = overlapMinutes(shift.startAt, shift.endAt, input.period)
    if (minutes <= 0) continue
    shiftSheet.addRow({
      title: shift.title,
      start: new Date(shift.startAt).toLocaleString('ru-RU'),
      end: new Date(shift.endAt).toLocaleString('ru-RU'),
      hours: Math.round(minutes / 6) / 10,
    })
  }
  const eventSheet = workbook.addWorksheet('События')
  eventSheet.columns = [
    { header: 'Название', key: 'title', width: 24 },
    { header: 'Начало', key: 'start', width: 22 },
  ]
  for (const event of input.events) {
    if (!inPeriod(event.startAt, input.period)) continue
    eventSheet.addRow({
      title: event.title,
      start: new Date(event.startAt).toLocaleString('ru-RU'),
    })
  }
  const buffer = await workbook.xlsx.writeBuffer()
  downloadBlob(input.filename, new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
}

const SYSTEM_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

function wrapLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (!text) return ['']
  const words = text.split(' ')
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current
      ? `${current} ${word}`
      : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
      continue
    }
    if (current) lines.push(current)
    if (ctx.measureText(word).width <= maxWidth) {
      current = word
      continue
    }
    let chunk = ''
    for (const char of word) {
      const next = chunk + char
      if (ctx.measureText(next).width > maxWidth && chunk) {
        lines.push(chunk)
        chunk = char
      } else {
        chunk = next
      }
    }
    current = chunk
  }
  if (current) lines.push(current)
  return lines
}

export async function downloadPdf(title: string, lines: string[], filename: string) {
  const { PDFDocument } = await import('pdf-lib')
  const pageWidth = 595
  const pageHeight = 842
  const scale = 2
  const margin = 48
  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) throw new Error('Не удалось подготовить PDF')
  const blocks = [
    { text: title, size: 18 },
    ...lines.map(text => ({ text, size: 12 })),
  ]
  const wrapped: { text: string, size: number }[] = []
  for (const block of blocks) {
    measure.font = `${block.size === 18
      ? 600
      : 400} ${block.size}px ${SYSTEM_FONT}`
    for (const text of wrapLine(measure, block.text, pageWidth - margin * 2)) wrapped.push({ text, size: block.size })
  }
  const sheets: HTMLCanvasElement[] = []
  const openPage = () => {
    const canvas = document.createElement('canvas')
    canvas.width = pageWidth * scale
    canvas.height = pageHeight * scale
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Не удалось подготовить PDF')
    ctx.scale(scale, scale)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, pageWidth, pageHeight)
    ctx.fillStyle = '#1f1a28'
    ctx.textBaseline = 'top'
    sheets.push(canvas)
    return { ctx, y: margin }
  }
  let page = openPage()
  for (const line of wrapped) {
    if (page.y + line.size > pageHeight - margin) page = openPage()
    page.ctx.font = `${line.size === 18
      ? 600
      : 400} ${line.size}px ${SYSTEM_FONT}`
    page.ctx.fillText(line.text, margin, page.y)
    page.y += line.size + 8
  }
  const pdf = await PDFDocument.create()
  for (const canvas of sheets) {
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => {
        if (value) resolve(value)
        else reject(new Error('Не удалось подготовить PDF'))
      }, 'image/png')
    })
    const image = await pdf.embedPng(await blob.arrayBuffer())
    pdf.addPage([pageWidth, pageHeight]).drawImage(image, {
      x: 0,
      y: 0,
      width: pageWidth,
      height: pageHeight,
    })
  }
  const bytes = await pdf.save()
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  downloadBlob(filename, new Blob([copy], { type: 'application/pdf' }))
}
