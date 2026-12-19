import type { LibraryBook, LibraryIssueRecord } from '../types/school';

export function computeDaysOverdue(dueDateStr: string, referenceDateStr?: string): number {
  const ref = (referenceDateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const dueMs = new Date(`${dueDateStr.slice(0, 10)}T00:00:00Z`).getTime();
  const refMs = new Date(`${ref}T00:00:00Z`).getTime();
  if (Number.isNaN(dueMs) || Number.isNaN(refMs) || refMs <= dueMs) return 0;
  return Math.floor((refMs - dueMs) / 86400000);
}

export function calculateIssueFine(
  issue: Pick<LibraryIssueRecord, 'due_date' | 'return_date' | 'status' | 'fine_per_day' | 'fine_amount'>,
  referenceDateStr?: string
): { daysOverdue: number; fineAmount: number; isOverdue: boolean } {
  if (issue.status === 'Returned') {
    const overdueAtReturn = issue.return_date
      ? computeDaysOverdue(issue.due_date, issue.return_date)
      : 0;
    return {
      daysOverdue: overdueAtReturn,
      fineAmount: issue.fine_amount,
      isOverdue: false,
    };
  }
  const daysOverdue = computeDaysOverdue(issue.due_date, referenceDateStr);
  const computedFine = Math.max(issue.fine_amount, daysOverdue * (issue.fine_per_day || 0));
  return {
    daysOverdue,
    fineAmount: computedFine,
    isOverdue: daysOverdue > 0,
  };
}

export function validateLibraryIssue(params: {
  book: LibraryBook | undefined;
  memberId: string;
  activeIssues: LibraryIssueRecord[];
}): void {
  const { book, memberId, activeIssues } = params;
  if (!book || !book.is_active) {
    throw new Error('Selected book is unavailable or archived.');
  }
  if (book.available_copies <= 0) {
    throw new Error(`No copies of "${book.title}" are currently available on the shelf.`);
  }
  const duplicateBorrow = activeIssues.some(
    (i) =>
      i.book_id === book.id &&
      i.member_id === memberId &&
      (i.status === 'Issued' || i.status === 'Overdue')
  );
  if (duplicateBorrow) {
    throw new Error('This member already holds an active copy of this book.');
  }
}

/**
 * Generates deterministic bar widths (1..3 units) for clean SVG barcode display.
 */
export function encodeBarcodePattern(code: string): number[] {
  const safe = code.trim() || 'RIS-0000';
  const bars: number[] = [2, 1, 1, 2]; // start guard
  for (let i = 0; i < safe.length; i += 1) {
    const charCode = safe.charCodeAt(i);
    bars.push((charCode % 3) + 1);
    bars.push(((charCode >> 2) % 2) + 1);
    bars.push(((charCode >> 4) % 3) + 1);
    bars.push(1);
  }
  bars.push(2, 1, 2); // stop guard
  return bars;
}

export function buildLibraryInventoryCsv(
  books: LibraryBook[],
  issues: LibraryIssueRecord[]
): string {
  const header =
    'Barcode,ISBN,Title,Author,Category,Shelf,Total Copies,Available Copies,Active Issues,Overdue Count';
  const rows = books.map((b) => {
    const bookIssues = issues.filter(
      (i) => i.book_id === b.id && (i.status === 'Issued' || i.status === 'Overdue')
    );
    const overdueCount = bookIssues.filter((i) => calculateIssueFine(i).isOverdue).length;
    return [
      b.barcode,
      b.isbn,
      `"${b.title.replace(/"/g, '""')}"`,
      `"${b.author.replace(/"/g, '""')}"`,
      `"${b.category}"`,
      `"${b.shelf_location}"`,
      b.total_copies,
      b.available_copies,
      bookIssues.length,
      overdueCount,
    ].join(',');
  });
  return [header, ...rows].join('\n');
}
