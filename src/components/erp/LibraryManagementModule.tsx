import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Plus,
  QrCode,
  RotateCcw,
  ScanBarcode,
  Search,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  buildLibraryInventoryCsv,
  calculateIssueFine,
  encodeBarcodePattern,
} from '../../services/libraryEngine';
import type { LibraryBook } from '../../types/school';

interface LibraryManagementModuleProps {
  mode: 'librarian' | 'member';
  memberType?: 'student' | 'teacher' | 'employee';
  memberId?: string;
  memberName?: string;
  memberCode?: string;
}

const BarcodeSvg: React.FC<{ code: string }> = ({ code }) => {
  const pattern = useMemo(() => encodeBarcodePattern(code), [code]);
  const totalUnits = pattern.reduce((a, b) => a + b, 0) + pattern.length;
  let cursor = 4;

  return (
    <div className="inline-flex flex-col items-center rounded border border-slate-200 bg-white px-2 py-1">
      <svg
        viewBox={`0 0 ${totalUnits + 8} 26`}
        className="h-6 w-28"
        role="img"
        aria-label={`Barcode ${code}`}
      >
        {pattern.map((w, idx) => {
          const x = cursor;
          cursor += w + 1;
          return (
            <rect
              key={`${idx}-${x}`}
              x={x}
              y={2}
              width={w}
              height={22}
              fill={idx % 2 === 0 ? '#0F294A' : '#1E293B'}
            />
          );
        })}
      </svg>
      <span className="font-mono text-[10px] tracking-wider text-slate-700">{code}</span>
    </div>
  );
};

export const LibraryManagementModule: React.FC<LibraryManagementModuleProps> = ({
  mode,
  memberType = 'student',
  memberId = '',
  memberName = '',
  memberCode = '',
}) => {
  const { user } = useAuth();
  const {
    data,
    upsertLibraryBook,
    issueLibraryBook,
    returnLibraryBook,
    markLibraryFinePaid,
  } = useSchoolData();

  const [tab, setTab] = useState<'catalog' | 'circulation' | 'my_books'>(
    mode === 'member' ? 'my_books' : 'catalog'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [scannerCode, setScannerCode] = useState('');
  const [selectedBookForBarcode, setSelectedBookForBarcode] = useState<LibraryBook | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Catalog Add / Edit form
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookIsbn, setBookIsbn] = useState('');
  const [bookBarcode, setBookBarcode] = useState('');
  const [bookPublisher, setBookPublisher] = useState('');
  const [bookCategory, setBookCategory] = useState('Mathematics');
  const [bookShelf, setBookShelf] = useState('A-01');
  const [bookCopies, setBookCopies] = useState(5);
  const [bookYear, setBookYear] = useState(2024);

  // Issue form
  const [issueBookId, setIssueBookId] = useState(data.libraryBooks[0]?.id || '');
  const [issueMemberType, setIssueMemberType] = useState<'student' | 'teacher' | 'employee'>('student');
  const [issueMemberId, setIssueMemberId] = useState(data.students[0]?.id || '');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [finePerDay, setFinePerDay] = useState(5);
  const [issueNotes, setIssueNotes] = useState('');

  const actorEmail = user?.email || 'librarian@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'librarian';
  const actorName = user?.fullName || 'Librarian';

  const bookMap = useMemo(
    () => new Map(data.libraryBooks.map((b) => [b.id, b])),
    [data.libraryBooks]
  );

  const categories = useMemo(() => {
    const set = new Set(data.libraryBooks.map((b) => b.category).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [data.libraryBooks]);

  const filteredBooks = useMemo(() => {
    const q = (scannerCode || searchQuery).trim().toLowerCase();
    return data.libraryBooks.filter((b) => {
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.barcode.toLowerCase().includes(q) ||
        b.shelf_location.toLowerCase().includes(q)
      );
    });
  }, [data.libraryBooks, searchQuery, scannerCode, categoryFilter]);

  const memberOptions = useMemo(() => {
    if (issueMemberType === 'student') {
      return data.students
        .filter((s) => s.is_active)
        .map((s) => ({ id: s.id, name: s.full_name, code: s.admission_number }));
    }
    if (issueMemberType === 'teacher') {
      return data.teachers
        .filter((t) => t.is_active)
        .map((t) => ({ id: t.id, name: t.full_name, code: t.employee_id }));
    }
    return data.employees
      .filter((e) => e.is_active)
      .map((e) => ({ id: e.id, name: e.full_name, code: e.employee_code }));
  }, [issueMemberType, data.students, data.teachers, data.employees]);

  const enrichedIssues = useMemo(() => {
    return data.libraryIssues.map((issue) => ({
      issue,
      book: bookMap.get(issue.book_id),
      fineInfo: calculateIssueFine(issue),
    }));
  }, [data.libraryIssues, bookMap]);

  const memberScopedIssues = useMemo(() => {
    if (!memberId) return [];
    return enrichedIssues.filter(
      (item) => item.issue.member_id === memberId && item.issue.member_type === memberType
    );
  }, [enrichedIssues, memberId, memberType]);

  const summary = useMemo(() => {
    const totalTitles = data.libraryBooks.length;
    const totalCopies = data.libraryBooks.reduce((s, b) => s + b.total_copies, 0);
    const availableCopies = data.libraryBooks.reduce((s, b) => s + b.available_copies, 0);
    const activeIssues = enrichedIssues.filter(
      (x) => x.issue.status === 'Issued' || x.issue.status === 'Overdue'
    );
    const overdueCount = activeIssues.filter((x) => x.fineInfo.isOverdue).length;
    const unpaidFines = enrichedIssues
      .filter((x) => x.fineInfo.fineAmount > 0 && !x.issue.fine_paid)
      .reduce((s, x) => s + x.fineInfo.fineAmount, 0);
    return {
      totalTitles,
      totalCopies,
      availableCopies,
      activeIssuesCount: activeIssues.length,
      overdueCount,
      unpaidFines,
    };
  }, [data.libraryBooks, enrichedIssues]);

  const resetBookForm = () => {
    setEditingBookId(null);
    setBookTitle('');
    setBookAuthor('');
    setBookIsbn('');
    setBookBarcode('');
    setBookPublisher('');
    setBookCopies(5);
    setBookYear(2024);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle.trim() || !bookAuthor.trim()) return;
    const existing = editingBookId ? bookMap.get(editingBookId) : undefined;
    const deltaCopies = existing ? bookCopies - existing.total_copies : 0;
    const nextAvail = existing
      ? Math.max(0, Math.min(bookCopies, existing.available_copies + deltaCopies))
      : bookCopies;

    const book: LibraryBook = {
      id: editingBookId || `lib-bk-${Date.now()}`,
      isbn: bookIsbn.trim() || `978-93-${Math.floor(100000 + Math.random() * 899999)}`,
      barcode:
        bookBarcode.trim() ||
        `RIS-LIB-${String(data.libraryBooks.length + 1).padStart(4, '0')}`,
      title: bookTitle.trim(),
      author: bookAuthor.trim(),
      publisher: bookPublisher.trim() || 'Academic Press',
      category: bookCategory.trim() || 'General',
      shelf_location: bookShelf.trim() || 'A-01',
      total_copies: Math.max(1, Number(bookCopies)),
      available_copies: nextAvail,
      publication_year: Number(bookYear) || 2024,
      is_active: true,
      created_at: existing?.created_at || new Date().toISOString(),
    };

    await upsertLibraryBook(book, actorEmail, actorRole);
    setBanner({
      ok: true,
      text: `${editingBookId ? 'Updated' : 'Added'} "${book.title}" (Barcode: ${book.barcode}).`,
    });
    resetBookForm();
  };

  const handleScanLookup = (code: string) => {
    setScannerCode(code);
    const trimmed = code.trim().toLowerCase();
    if (!trimmed) return;
    const matched = data.libraryBooks.find(
      (b) => b.barcode.toLowerCase() === trimmed || b.isbn.toLowerCase() === trimmed
    );
    if (matched) {
      setIssueBookId(matched.id);
      setSelectedBookForBarcode(matched);
      setBanner({
        ok: true,
        text: `Barcode matched: "${matched.title}" (${matched.available_copies}/${matched.total_copies} copies on shelf ${matched.shelf_location}).`,
      });
    }
  };

  const handleIssueBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenMember = memberOptions.find((m) => m.id === issueMemberId);
    if (!chosenMember || !issueBookId) {
      setBanner({ ok: false, text: 'Select both a book and a valid library member.' });
      return;
    }
    try {
      await issueLibraryBook({
        bookId: issueBookId,
        memberType: issueMemberType,
        memberId: chosenMember.id,
        memberName: chosenMember.name,
        memberCode: chosenMember.code,
        dueDate,
        finePerDay: Number(finePerDay) || 5,
        issuedBy: actorName,
        notes: issueNotes.trim(),
      });
      setIssueNotes('');
      setBanner({
        ok: true,
        text: `Issued book to ${chosenMember.name} (${chosenMember.code}) until ${dueDate}.`,
      });
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to issue selected book.',
      });
    }
  };

  const handleReturnBook = async (issueId: string, fineAmount: number) => {
    try {
      await returnLibraryBook({
        issueId,
        returnDate: new Date().toISOString().slice(0, 10),
        finePaid: fineAmount > 0,
        notes: fineAmount > 0 ? `Returned with INR ${fineAmount} overdue fine settled.` : 'Returned in good condition.',
      });
      setBanner({ ok: true, text: 'Book return recorded and shelf stock updated.' });
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to process return.',
      });
    }
  };

  const handleExportCsv = () => {
    const csv = buildLibraryInventoryCsv(data.libraryBooks, data.libraryIssues);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ris_library_inventory_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#0F294A]">
            <BookOpen className="h-5 w-5 text-[#D4AD60]" />
            {mode === 'librarian' ? 'Library Management System' : 'School Library & Borrowed Books'}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {mode === 'librarian'
              ? 'Manage book catalog, Code128 barcode labels, student/staff issue & return circulation, and overdue fine tracking.'
              : `Viewing library availability and active borrowed items for ${memberName || 'your account'} (${memberCode || memberType}).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'librarian' && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Inventory CSV
            </button>
          )}
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-xs font-medium ${
            banner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Catalog Titles
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            {summary.totalTitles}
          </div>
          <div className="mt-1 text-xs text-slate-600">{summary.totalCopies} total copies</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Available on Shelf
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {summary.availableCopies}
          </div>
          <div className="mt-1 text-xs text-slate-600">Ready for issue</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Issues
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            {summary.activeIssuesCount}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {summary.overdueCount} overdue book(s)
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Unpaid Overdue Fines
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
            ₹{summary.unpaidFines.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-slate-600">Auto-calculated per day</div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {mode === 'member' && (
          <button
            type="button"
            onClick={() => setTab('my_books')}
            className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
              tab === 'my_books'
                ? 'bg-[#0F294A] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            My Borrowed Books ({memberScopedIssues.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'catalog'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Book Catalog & Barcodes ({data.libraryBooks.length})
        </button>
        {mode === 'librarian' && (
          <button
            type="button"
            onClick={() => setTab('circulation')}
            className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
              tab === 'circulation'
                ? 'bg-[#0F294A] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Issue, Return & Fines ({data.libraryIssues.length})
          </button>
        )}
      </div>

      {/* Member's Own Borrowed Books */}
      {tab === 'my_books' && mode === 'member' && (
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h3 className="font-serif text-base font-bold text-[#0F294A]">
              Borrowed Books & Overdue Status
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Book Title</th>
                  <th className="px-4 py-2.5 font-semibold">Barcode</th>
                  <th className="px-4 py-2.5 font-semibold">Issue Date</th>
                  <th className="px-4 py-2.5 font-semibold">Due Date</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Fine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {memberScopedIssues.map(({ issue, book, fineInfo }) => (
                  <tr key={issue.id}>
                    <td className="px-4 py-3 font-semibold text-[#0F294A]">
                      {book?.title || issue.book_id}
                      <div className="text-[11px] font-normal text-slate-500">{book?.author}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">{book?.barcode || '—'}</td>
                    <td className="px-4 py-3 font-mono">{issue.issue_date}</td>
                    <td className="px-4 py-3 font-mono">{issue.due_date}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold ${
                          issue.status === 'Returned'
                            ? 'bg-emerald-50 text-emerald-700'
                            : fineInfo.isOverdue
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {fineInfo.isOverdue && issue.status !== 'Returned'
                          ? `Overdue (${fineInfo.daysOverdue}d)`
                          : issue.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#0F294A]">
                      {fineInfo.fineAmount > 0 ? (
                        <span className={issue.fine_paid ? 'text-emerald-700' : 'text-rose-700'}>
                          ₹{fineInfo.fineAmount} ({issue.fine_paid ? 'Paid' : 'Due'})
                        </span>
                      ) : (
                        '₹0'
                      )}
                    </td>
                  </tr>
                ))}
                {memberScopedIssues.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No library books are currently issued under your account. Browse the Book
                      Catalog tab to check shelf availability.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Book Catalog & Barcode Lookup */}
      {tab === 'catalog' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className={`space-y-4 ${mode === 'librarian' ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="relative min-w-[200px] flex-1">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setScannerCode('');
                  }}
                  placeholder="Search by title, author, ISBN, or shelf..."
                  className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
                />
              </div>

              <div className="relative min-w-[180px]">
                <ScanBarcode className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#0F294A]" />
                <input
                  type="text"
                  value={scannerCode}
                  onChange={(e) => handleScanLookup(e.target.value)}
                  placeholder="Scan barcode (e.g. RIS-LIB-1001)"
                  className="w-full rounded-md border border-[#D4AD60] bg-[#F7F6F1] py-1.5 pl-8 pr-3 font-mono text-xs text-[#0F294A]"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'all' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            {selectedBookForBarcode && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4AD60] bg-[#F7F6F1] p-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F294A]">
                    Scanned / Selected Barcode Label
                  </div>
                  <div className="text-sm font-bold text-[#0F294A]">
                    {selectedBookForBarcode.title} — Shelf {selectedBookForBarcode.shelf_location}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <BarcodeSvg code={selectedBookForBarcode.barcode} />
                  <button
                    type="button"
                    onClick={() => setSelectedBookForBarcode(null)}
                    className="text-xs text-slate-600 underline"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Title & Author</th>
                    <th className="px-4 py-2.5 font-semibold">Category & Shelf</th>
                    <th className="px-4 py-2.5 font-semibold">Barcode Label</th>
                    <th className="px-4 py-2.5 font-semibold">Copies</th>
                    {mode === 'librarian' && (
                      <th className="px-4 py-2.5 font-semibold">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBooks.map((book) => (
                    <tr key={book.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#0F294A]">{book.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {book.author} • ISBN {book.isbn}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-700">{book.category}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          Shelf {book.shelf_location}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <BarcodeSvg code={book.barcode} />
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        <span
                          className={`font-bold ${
                            book.available_copies > 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {book.available_copies}
                        </span>
                        <span className="text-slate-500"> / {book.total_copies}</span>
                      </td>
                      {mode === 'librarian' && (
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setIssueBookId(book.id);
                                setTab('circulation');
                              }}
                              className="shrink-0 whitespace-nowrap rounded bg-[#0F294A] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#193b68]"
                            >
                              Issue
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBookId(book.id);
                                setBookTitle(book.title);
                                setBookAuthor(book.author);
                                setBookIsbn(book.isbn);
                                setBookBarcode(book.barcode);
                                setBookPublisher(book.publisher);
                                setBookCategory(book.category);
                                setBookShelf(book.shelf_location);
                                setBookCopies(book.total_copies);
                                setBookYear(book.publication_year);
                              }}
                              className="shrink-0 whitespace-nowrap rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedBookForBarcode(book)}
                              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-[#0F294A] hover:bg-slate-50"
                            >
                              <QrCode className="h-3 w-3" />
                              Tag
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                  {filteredBooks.length === 0 && (
                    <tr>
                      <td colSpan={mode === 'librarian' ? 5 : 4} className="px-4 py-8 text-center text-slate-500">
                        No catalog titles matched your search or barcode scan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {mode === 'librarian' && (
            <form
              onSubmit={handleSaveBook}
              className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
                  <Plus className="h-4 w-4 text-[#D4AD60]" />
                  {editingBookId ? 'Edit Catalog Book' : 'Add New Book'}
                </h3>
                {editingBookId && (
                  <button
                    type="button"
                    onClick={resetBookForm}
                    className="text-xs text-slate-500 underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Title *</label>
                <input
                  type="text"
                  required
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                  placeholder="e.g. NCERT Physics Class XII Part I"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Author *</label>
                <input
                  type="text"
                  required
                  value={bookAuthor}
                  onChange={(e) => setBookAuthor(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">ISBN</label>
                  <input
                    type="text"
                    value={bookIsbn}
                    onChange={(e) => setBookIsbn(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                    placeholder="978-81-..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Barcode Code
                  </label>
                  <input
                    type="text"
                    value={bookBarcode}
                    onChange={(e) => setBookBarcode(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                    placeholder="Auto if blank"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                  <input
                    type="text"
                    value={bookCategory}
                    onChange={(e) => setBookCategory(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Shelf Location
                  </label>
                  <input
                    type="text"
                    value={bookShelf}
                    onChange={(e) => setBookShelf(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Copies</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={bookCopies}
                    onChange={(e) => setBookCopies(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div className="col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Year</label>
                  <input
                    type="number"
                    min={1950}
                    max={2035}
                    value={bookYear}
                    onChange={(e) => setBookYear(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div className="col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Publisher</label>
                  <input
                    type="text"
                    value={bookPublisher}
                    onChange={(e) => setBookPublisher(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
              >
                {editingBookId ? 'Update Catalog Record' : 'Add Book & Generate Barcode'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Circulation: Issue, Return & Fine Collection */}
      {tab === 'circulation' && mode === 'librarian' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleIssueBook}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
              <UserCheck className="h-4 w-4 text-[#D4AD60]" />
              Issue Book to Member
            </h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Scan Barcode to Select Book
              </label>
              <input
                type="text"
                value={scannerCode}
                onChange={(e) => handleScanLookup(e.target.value)}
                placeholder="Scan or type barcode..."
                className="w-full rounded-md border border-[#D4AD60] bg-[#F7F6F1] px-3 py-1.5 font-mono text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Book *</label>
              <select
                value={issueBookId}
                onChange={(e) => setIssueBookId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                {data.libraryBooks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.available_copies} avail.) [{b.barcode}]
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Member Type
                </label>
                <select
                  value={issueMemberType}
                  onChange={(e) => {
                    const nextType = e.target.value as 'student' | 'teacher' | 'employee';
                    setIssueMemberType(nextType);
                    if (nextType === 'student') setIssueMemberId(data.students[0]?.id || '');
                    else if (nextType === 'teacher') setIssueMemberId(data.teachers[0]?.id || '');
                    else setIssueMemberId(data.employees[0]?.id || '');
                  }}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                  <option value="employee">Staff / Employee</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Member *</label>
                <select
                  value={issueMemberId}
                  onChange={(e) => setIssueMemberId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  {memberOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Due Date</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Fine / Day (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={finePerDay}
                  onChange={(e) => setFinePerDay(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
              <input
                type="text"
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder="Optional condition or remark..."
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              Issue Book Now
            </button>
          </form>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white lg:col-span-8">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-base font-bold text-[#0F294A]">
                Circulation Register & Overdue Fine Ledger
              </h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Book</th>
                  <th className="px-3 py-2.5 font-semibold">Member</th>
                  <th className="px-3 py-2.5 font-semibold">Issued / Due</th>
                  <th className="px-3 py-2.5 font-semibold">Status & Fine</th>
                  <th className="px-3 py-2.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrichedIssues.map(({ issue, book, fineInfo }) => (
                  <tr key={issue.id}>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-[#0F294A]">
                        {book?.title || issue.book_id}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {book?.barcode}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-800">{issue.member_name}</div>
                      <div className="text-[11px] capitalize text-slate-500">
                        {issue.member_type} • {issue.member_code}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-600">
                      <div>Out: {issue.issue_date}</div>
                      <div>Due: {issue.due_date}</div>
                      {issue.return_date && (
                        <div className="text-emerald-700">In: {issue.return_date}</div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1">
                        {fineInfo.isOverdue && issue.status !== 'Returned' && (
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                        )}
                        <span
                          className={`font-semibold ${
                            issue.status === 'Returned'
                              ? 'text-emerald-700'
                              : fineInfo.isOverdue
                                ? 'text-rose-700'
                                : 'text-[#0F294A]'
                          }`}
                        >
                          {fineInfo.isOverdue && issue.status !== 'Returned'
                            ? `Overdue (${fineInfo.daysOverdue}d)`
                            : issue.status}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px]">
                        {fineInfo.fineAmount > 0 ? (
                          <span className={issue.fine_paid ? 'text-emerald-700' : 'text-rose-700'}>
                            Fine: ₹{fineInfo.fineAmount}{' '}
                            {issue.fine_paid ? '(Paid)' : '(Unpaid)'}
                          </span>
                        ) : (
                          <span className="text-slate-500">No fine</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {issue.status !== 'Returned' && (
                          <button
                            type="button"
                            onClick={() => handleReturnBook(issue.id, fineInfo.fineAmount)}
                            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Return
                          </button>
                        )}
                        {fineInfo.fineAmount > 0 && !issue.fine_paid && (
                          <button
                            type="button"
                            onClick={() => markLibraryFinePaid(issue.id)}
                            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Mark Fine Paid
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
