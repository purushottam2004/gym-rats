/** Pure Books day-list helpers (no cross-module imports — keeps node:test happy). */

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

/** Local copy of ordinalSuffix — avoid importing so node:test can load this file alone. */
function dayOrdinalSuffix(n: number): string {
  const abs = Math.abs(Math.trunc(n))
  const mod100 = abs % 100
  if (mod100 >= 11 && mod100 <= 13) return 'th'
  switch (abs % 10) {
    case 1:
      return 'st'
    case 2:
      return 'nd'
    case 3:
      return 'rd'
    default:
      return 'th'
  }
}

/**
 * Secondary line under an overdue chapter title, e.g. "Overdue from 25th Nov".
 * Uses the chapter's scheduled_on day (not today).
 */
export function formatChapterOverdueFrom(scheduledOn: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledOn)) return null
  const [year, month, day] = scheduledOn.split('-').map(Number)
  if (!year || !month || !day || month < 1 || month > 12 || day < 1 || day > 31) return null
  const monthLabel = SHORT_MONTHS[month - 1]
  return `Overdue from ${day}${dayOrdinalSuffix(day)} ${monthLabel}`
}

export type Book = {
  id: string
  title: string
  author: string | null
  remind_enabled: boolean
  remind_every_minutes: number | null
  active: boolean
  sort_order: number
}

export type BookChapter = {
  id: string
  book_id: string
  title: string
  sort_order: number
  page_start: number | null
  page_end: number | null
  scheduled_on: string | null
  due_time: string | null
  completed_at: string | null
}

export type BookChapterDayRow = BookChapter & {
  book_title: string
  book_author: string | null
  overdue: boolean
}

/** One book’s due chapters for a day view (Books tab sections). */
export type BookChapterDayGroup = {
  book_id: string
  book_title: string
  book_author: string | null
  chapters: BookChapterDayRow[]
}

/**
 * Chapters visible on a day view.
 * - Exact schedule match for that day.
 * - When viewing today: also incomplete chapters scheduled earlier (overdue roll-forward).
 */
export function chaptersForDay(input: {
  chapters: BookChapter[]
  booksById: Map<string, Book>
  day: string
  today: string
}): BookChapterDayRow[] {
  const rows: BookChapterDayRow[] = []
  for (const chapter of input.chapters) {
    if (!chapter.scheduled_on) continue
    const book = input.booksById.get(chapter.book_id)
    if (!book || !book.active) continue

    const exact = chapter.scheduled_on === input.day
    const overdue =
      input.day === input.today &&
      chapter.scheduled_on < input.today &&
      chapter.completed_at == null

    if (!exact && !overdue) continue

    rows.push({
      ...chapter,
      book_title: book.title,
      book_author: book.author,
      overdue,
    })
  }

  rows.sort((a, b) => {
    const timeA = a.due_time ?? '99:99'
    const timeB = b.due_time ?? '99:99'
    if (timeA !== timeB) return timeA.localeCompare(timeB)
    if (a.book_title !== b.book_title) return a.book_title.localeCompare(b.book_title)
    return a.sort_order - b.sort_order
  })
  return rows
}

/**
 * Same day rows as `chaptersForDay`, grouped into one section per book
 * (Lifts-style cards). Within a book: due time, then chapter order.
 * Book order: earliest chapter due time, then title.
 */
export function chaptersByBookForDay(input: {
  chapters: BookChapter[]
  booksById: Map<string, Book>
  day: string
  today: string
}): BookChapterDayGroup[] {
  const rows = chaptersForDay(input)
  const groups = new Map<string, BookChapterDayGroup>()
  for (const row of rows) {
    let group = groups.get(row.book_id)
    if (!group) {
      group = {
        book_id: row.book_id,
        book_title: row.book_title,
        book_author: row.book_author,
        chapters: [],
      }
      groups.set(row.book_id, group)
    }
    group.chapters.push(row)
  }

  const list = [...groups.values()]
  for (const group of list) {
    group.chapters.sort((a, b) => {
      const timeA = a.due_time ?? '99:99'
      const timeB = b.due_time ?? '99:99'
      if (timeA !== timeB) return timeA.localeCompare(timeB)
      return a.sort_order - b.sort_order
    })
  }
  list.sort((a, b) => {
    const timeA = a.chapters[0]?.due_time ?? '99:99'
    const timeB = b.chapters[0]?.due_time ?? '99:99'
    if (timeA !== timeB) return timeA.localeCompare(timeB)
    return a.book_title.localeCompare(b.book_title)
  })
  return list
}

export function chapterIsComplete(chapter: Pick<BookChapter, 'completed_at'>): boolean {
  return chapter.completed_at != null
}

/** Overall chapter completion for a book (Your books green fill). */
export function bookChapterProgress(chapters: Pick<BookChapter, 'completed_at'>[]): {
  done: number
  target: number
  ratio: number
  complete: boolean
} {
  const target = chapters.length
  let done = 0
  for (const chapter of chapters) {
    if (chapterIsComplete(chapter)) done += 1
  }
  const ratio = target > 0 ? Math.min(1, done / target) : 0
  return {
    done,
    target,
    ratio,
    complete: target > 0 && done >= target,
  }
}

export function applyChapterCompletion(
  chapters: BookChapter[],
  chapterId: string,
  completedAt: string | null,
): BookChapter[] {
  return chapters.map((chapter) =>
    chapter.id === chapterId ? { ...chapter, completed_at: completedAt } : chapter,
  )
}
