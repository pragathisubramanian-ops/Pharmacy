import { useMemo } from 'react';
import {
  Briefcase,
  Car,
  HeartPulse,
  Home,
  PieChart,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Zap,
} from 'lucide-react';
import { TransactionRecord } from '../types';
import { formatINR, getMonthDropdownOptions } from '../utils/formatters';

interface StatsViewProps {
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  transactions: TransactionRecord[];
}

function CategoryIcon({ category }: { category: string }) {
  const lower = category.toLowerCase();
  if (lower.includes('grocer') || lower.includes('food')) return <ShoppingCart className="w-4 h-4" />;
  if (lower.includes('util')) return <Zap className="w-4 h-4" />;
  if (lower.includes('hous') || lower.includes('rent')) return <Home className="w-4 h-4" />;
  if (lower.includes('travel') || lower.includes('taxi')) return <Car className="w-4 h-4" />;
  if (lower.includes('health')) return <HeartPulse className="w-4 h-4" />;
  if (lower.includes('shop')) return <ShoppingBag className="w-4 h-4" />;
  if (lower.includes('work')) return <Briefcase className="w-4 h-4" />;
  return <Receipt className="w-4 h-4" />;
}

export function StatsView({
  selectedMonth,
  onChangeMonth,
  transactions,
}: StatsViewProps) {
  const monthOptions = useMemo(
    () => getMonthDropdownOptions(transactions),
    [transactions]
  );

  const filtered = useMemo(() => {
    if (selectedMonth === 'ALL') return transactions;
    return transactions.filter((tx) => tx.monthKey === selectedMonth);
  }, [transactions, selectedMonth]);

  const { totalIncome, paidExpenses, pendingPayLater, categoryRows } = useMemo(() => {
    let inc = 0;
    let paidExp = 0;
    let pendingExp = 0;
    const catMap = new Map<string, number>();

    for (const tx of filtered) {
      if (tx.type === 'income' && tx.status === 'paid') {
        inc += tx.amount;
      } else if (tx.type === 'expense') {
        if (tx.status === 'paid') {
          paidExp += tx.amount;
          const cat = tx.category || 'General';
          catMap.set(cat, (catMap.get(cat) || 0) + tx.amount);
        } else {
          pendingExp += tx.amount;
        }
      }
    }

    const totalPaidExp = paidExp || 1;
    const rows = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: Math.round((amount / totalPaidExp) * 100),
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      totalIncome: inc,
      paidExpenses: paidExp,
      pendingPayLater: pendingExp,
      categoryRows: rows,
    };
  }, [filtered]);

  const cashflowTotal = totalIncome + paidExpenses + pendingPayLater;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    if (cashflowTotal <= 0) return [];
    const raw = [
      { label: 'Total Income', value: totalIncome, color: '#22C55E' },
      { label: 'Paid Expenses', value: paidExpenses, color: '#7B5CFA' },
      { label: 'Pending Dues', value: pendingPayLater, color: '#F59E0B' },
    ];
    let offset = 0;
    return raw.map((seg) => {
      const length = (seg.value / cashflowTotal) * circumference;
      const item = {
        ...seg,
        length,
        offset,
        pct: Math.round((seg.value / cashflowTotal) * 100),
      };
      offset += length;
      return item;
    });
  }, [cashflowTotal, totalIncome, paidExpenses, pendingPayLater, circumference]);

  return (
    <div className="p-4 pb-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-[#1A1826] dark:text-[#F4F2FA]">
          Analytics
        </h2>
        <select
          aria-label="Select month for statistics"
          value={selectedMonth}
          onChange={(e) => onChangeMonth(e.target.value)}
          className="min-h-[40px] px-3 py-1.5 rounded-full bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-xs font-semibold text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
        >
          {monthOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Horizontal Split Donut + Total Spent Card */}
      <div className="rounded-[28px] bg-white/95 dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-5 card-shadow space-y-4">
        {cashflowTotal <= 0 ? (
          <div className="py-6 text-center">
            <div className="w-11 h-11 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center mx-auto mb-3">
              <PieChart className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">No cashflow in this period</p>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1">
              Record income or expenditures to view your breakdown ring.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120" role="img" aria-label="Cashflow distribution donut chart">
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    className="stroke-[#EAE5F5] dark:stroke-[#272338]"
                    strokeWidth="16"
                  />
                  {segments.map((seg) => (
                    <circle
                      key={seg.label}
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={`${seg.length} ${circumference}`}
                      strokeDashoffset={-seg.offset}
                      strokeLinecap="butt"
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                  <span className="text-[10px] font-medium text-[#6E6A7C] dark:text-[#9D97B0]">Volume</span>
                  <span className="tabular-nums-mono text-xs font-bold text-[#1A1826] dark:text-[#F4F2FA] mt-0.5 truncate max-w-full">
                    {formatINR(cashflowTotal)}
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="text-xs font-medium text-[#6E6A7C] dark:text-[#9D97B0]">Total Spent</p>
                  <p className="tabular-nums-mono text-2xl font-bold text-[#1A1826] dark:text-[#F4F2FA] tracking-tight truncate">
                    {formatINR(paidExpenses)}
                  </p>
                </div>
                <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0]">
                  Income <span className="tabular-nums-mono font-semibold text-emerald-600 dark:text-emerald-400">{formatINR(totalIncome)}</span>
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#F0ECF8] dark:border-[#272338]">
              {segments.map((seg) => (
                <div key={seg.label} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="font-semibold text-[#1A1826] dark:text-[#DDD9EC] truncate">{seg.label}</span>
                    <span className="tabular-nums-mono text-[#6E6A7C] dark:text-[#9D97B0]">({seg.pct}%)</span>
                  </div>
                  <span className="tabular-nums-mono font-bold text-[#1A1826] dark:text-[#F4F2FA] shrink-0">
                    {formatINR(seg.value)}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Spending by Category */}
      <div className="rounded-[28px] bg-white/95 dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-5 card-shadow space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA]">
            Spending by Category
          </h3>
          <span className="tabular-nums-mono text-xs font-semibold text-[#6E6A7C] dark:text-[#9D97B0]">
            {formatINR(paidExpenses)}
          </span>
        </div>

        {categoryRows.length === 0 ? (
          <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] py-3">
            No paid expenses recorded for this period yet.
          </p>
        ) : (
          <div className="space-y-4">
            {categoryRows.map((row) => (
              <div key={row.category} className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center shrink-0">
                  <CategoryIcon category={row.category} />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-[#1A1826] dark:text-[#F4F2FA] truncate">{row.category}</span>
                    <span className="tabular-nums-mono text-[#1A1826] dark:text-[#DDD9EC] font-semibold shrink-0">
                      {formatINR(row.amount)} · {row.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EFEAFF] dark:bg-[#241E3B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#7B5CFA] dark:bg-[#8B6EFF] transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
