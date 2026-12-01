import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ExpenseCategory, ExpenseRecord, Order, StaffRole } from '../../types/kavezo';
import { computeSalesMetrics, formatBDT, hasRolePermission } from '../../utils/cafeLogic';

interface AdminExpensesTabProps {
  expenses: ExpenseRecord[];
  orders: Order[];
  userRole: StaffRole;
  onAddExpense: (payload: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    paymentDate: string;
    notes?: string;
  }) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
}

const EXP_CATEGORIES: ExpenseCategory[] = [
  'Ingredients',
  'Staff Salaries',
  'Rent',
  'Electricity',
  'Water',
  'Packaging',
  'Maintenance',
  'Marketing',
  'Other Expenses',
];

export function AdminExpensesTab({
  expenses,
  orders,
  userRole,
  onAddExpense,
  onDeleteExpense,
}: AdminExpensesTabProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Ingredients');
  const [amount, setAmount] = useState(1200);
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canEdit = hasRolePermission(userRole, ['Super Admin', 'Manager']);
  const metrics = computeSalesMetrics(orders, { preset: 'all', expenses });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 2 || amount <= 0) {
      setError('Please provide an expense title and positive amount.');
      return;
    }
    try {
      await onAddExpense({
        title: title.trim(),
        category,
        amount,
        paymentDate,
        notes: notes.trim() || undefined,
      });
      setTitle('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-[#E5DACB] bg-white p-5">
          <p className="text-xs text-[#6B584C]">All-Time Net Sales</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#361C11] tabular-nums">
            {formatBDT(metrics.netSales)}
          </p>
        </div>
        <div className="rounded-3xl border border-[#E5DACB] bg-white p-5">
          <p className="text-xs text-[#6B584C]">Recorded Café Expenses</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#B83B14] tabular-nums">
            {formatBDT(metrics.totalExpenses)}
          </p>
        </div>
        <div className="rounded-3xl border border-[#E5DACB] bg-white p-5">
          <p className="text-xs text-[#6B584C]">Estimated Net Profit</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#2E7D32] tabular-nums">
            {metrics.hasExpenseData ? formatBDT(metrics.netProfit ?? 0) : 'No expenses recorded'}
          </p>
        </div>
      </div>

      {canEdit && (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-[#E5DACB] bg-white p-5 space-y-3"
        >
          <h3 className="font-display text-lg font-extrabold text-[#361C11]">
            Log Café Expense
          </h3>
          {error && (
            <p className="rounded-xl bg-[#FDECEA] px-3 py-2 text-xs font-semibold text-[#C62828]">
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Expense title (e.g. Monthly Milk Supply)"
              className="h-10 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm sm:col-span-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="h-10 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs font-semibold"
            >
              {EXP_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              aria-label="Expense amount in BDT"
              className="h-10 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              aria-label="Expense payment date"
              className="h-10 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs"
            />
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes / Invoice ref (optional)"
              className="h-10 flex-1 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs"
            />
            <button
              type="submit"
              className="h-10 rounded-full bg-[#B83B14] px-6 text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
            >
              Record Expense
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {expenses.map((ex) => (
          <div
            key={ex.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E5DACB] bg-white p-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-extrabold text-[#361C11]">{ex.title}</span>
                <span className="rounded-full bg-[#FAF6F0] px-2.5 py-0.5 text-[10px] font-bold text-[#5A463B]">
                  {ex.category}
                </span>
              </div>
              <p className="text-xs text-[#8A7668] tabular-nums">
                {ex.paymentDate} · Logged by {ex.createdBy}
                {ex.notes ? ` · ${ex.notes}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-base font-extrabold text-[#B83B14] tabular-nums">
                {formatBDT(ex.amount)}
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void onDeleteExpense(ex.id)}
                  aria-label={`Delete expense ${ex.title}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F2C6C2] text-[#C62828] hover:bg-[#FDECEA] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
