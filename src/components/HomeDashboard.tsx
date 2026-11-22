import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Lock,
  PlusCircle,
  Wallet,
} from 'lucide-react';
import { PRIORITY_ORDER, TaskItem, TransactionRecord } from '../types';
import {
  formatINR,
  getDeadlineDeltaText,
  getMonthDropdownOptions,
} from '../utils/formatters';

interface HomeDashboardProps {
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  transactions: TransactionRecord[];
  tasks: TaskItem[];
  onOpenTransactions: () => void;
  onOpenPendingDues: () => void;
  onOpenTaskCreation: () => void;
  onOpenTasksList: () => void;
  onPayTask: (task: TaskItem) => void;
  onCloseTask: (taskId: string) => Promise<void>;
}

type HomeTaskStatusTab = 'pending' | 'completed' | 'urgent';

export function HomeDashboard({
  selectedMonth,
  onChangeMonth,
  transactions,
  tasks,
  onOpenTransactions,
  onOpenPendingDues,
  onOpenTaskCreation,
  onOpenTasksList,
  onPayTask,
  onCloseTask,
}: HomeDashboardProps) {
  const [closingId, setClosingId] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<HomeTaskStatusTab>('pending');

  const monthOptions = useMemo(
    () => getMonthDropdownOptions(transactions),
    [transactions]
  );

  const filteredTx = useMemo(() => {
    if (selectedMonth === 'ALL') return transactions;
    return transactions.filter((tx) => tx.monthKey === selectedMonth);
  }, [transactions, selectedMonth]);

  const { totalIncome, paidExpenses, currentBalance, pendingList, pendingTotal, savingsPct } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filteredTx) {
      if (tx.type === 'income' && tx.status === 'paid') {
        inc += tx.amount;
      } else if (tx.type === 'expense' && tx.status === 'paid') {
        exp += tx.amount;
      }
    }
    const allPending = transactions.filter((tx) => tx.type === 'expense' && tx.status === 'pending');
    const pTotal = allPending.reduce((acc, item) => acc + item.amount, 0);
    const ratio =
      inc > 0 ? Math.max(0, Math.min(100, Math.round(((inc - exp) / inc) * 100))) : 0;
    return {
      totalIncome: inc,
      paidExpenses: exp,
      currentBalance: inc - exp,
      pendingList: allPending,
      pendingTotal: pTotal,
      savingsPct: ratio,
    };
  }, [filteredTx, transactions]);

  const { openTasks, completedTasks, urgentTasks } = useMemo(() => {
    const open = tasks
      .filter((t) => t.status === 'open')
      .sort((a, b) => {
        const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        if (pDiff !== 0) return pDiff;
        return a.deadline.localeCompare(b.deadline);
      });
    const completed = tasks
      .filter((t) => t.status === 'closed')
      .sort((a, b) => (b.closedAt || '').localeCompare(a.closedAt || ''));
    const urgent = open.filter(
      (t) => t.priority === 'Urgent' || getDeadlineDeltaText(t.deadline).isUrgentSoon
    );
    return {
      openTasks: open,
      completedTasks: completed,
      urgentTasks: urgent,
    };
  }, [tasks]);

  const displayedTasks = useMemo(() => {
    if (statusTab === 'completed') return completedTasks;
    if (statusTab === 'urgent') return urgentTasks;
    return openTasks;
  }, [statusTab, openTasks, completedTasks, urgentTasks]);

  const handleQuickClose = async (taskId: string) => {
    setClosingId(taskId);
    try {
      await onCloseTask(taskId);
    } finally {
      setClosingId(null);
    }
  };

  const priorityTextColor = (p: TaskItem['priority']) => {
    switch (p) {
      case 'Urgent':
        return 'text-[#B42336] dark:text-rose-400 font-semibold';
      case 'High':
        return 'text-[#9A4D12] dark:text-amber-400 font-semibold';
      case 'Medium':
        return 'text-[#7B5CFA] dark:text-[#A992FF] font-semibold';
      case 'Low':
      default:
        return 'text-[#1D6B3A] dark:text-emerald-400 font-medium';
    }
  };

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDash = (savingsPct / 100) * ringCircumference;

  return (
    <div className="px-4 pb-6 pt-1 space-y-4">
      {/* 1. FIRST ON FRONT PAGE: Transaction & Task Creation Icons */}
      <section aria-label="Primary actions">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenTransactions}
            className="min-h-[88px] rounded-[26px] bg-white/95 dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] hover:border-[#7B5CFA] p-3.5 text-left card-shadow flex flex-col justify-between transition-all active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-full bg-[#7B5CFA] dark:bg-[#8B6EFF] text-white flex items-center justify-center shadow-sm shadow-[#7B5CFA]/25">
                <Wallet className="w-5 h-5" />
              </span>
              <ChevronRight className="w-4 h-4 text-[#7B5CFA] dark:text-[#A992FF]" />
            </div>
            <div className="mt-2.5">
              <p className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] leading-tight">
                Transactions
              </p>
              <p className="text-[11px] text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5 truncate">
                Income & Expenses
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenTaskCreation}
            className="min-h-[88px] rounded-[26px] bg-white/95 dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] hover:border-[#7B5CFA] p-3.5 text-left card-shadow flex flex-col justify-between transition-all active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-full bg-[#DDF272] dark:bg-[#C9E85B] text-[#1D260C] flex items-center justify-center shadow-sm">
                <PlusCircle className="w-5 h-5" />
              </span>
              <ChevronRight className="w-4 h-4 text-[#6E6A7C] dark:text-[#9D97B0]" />
            </div>
            <div className="mt-2.5">
              <p className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] leading-tight">
                Task Creation
              </p>
              <p className="text-[11px] text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5 truncate">
                One-Time & Monthly
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 2. BELOW ICONS: Monthly Summary for Transactions (Frosted Lavender Card like Screen 1) */}
      <section aria-label="Monthly transaction summary" className="space-y-2.5">
        <div className="rounded-[28px] bg-white/80 dark:bg-[#1B172A]/90 backdrop-blur-md border border-white/90 dark:border-[#2E2846] p-4 card-shadow space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA]">
                Monthly Summary
              </h2>
              <p className="text-[11px] text-[#6E6A7C] dark:text-[#9D97B0]">
                Transaction overview
              </p>
            </div>

            <label className="sr-only" htmlFor="home-month-select">
              Filter by month
            </label>
            <select
              id="home-month-select"
              value={selectedMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              className="min-h-[38px] px-3 py-1 rounded-full bg-white dark:bg-[#13101E] border border-[#E6E1F3] dark:border-[#2D2742] text-xs font-semibold text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
            >
              {monthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-4">
            {/* Circular Progress Ring (Matches Screen 1 Today's Progress) */}
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" role="img" aria-label="Monthly savings balance ring">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  className="stroke-[#E5DCF8] dark:stroke-[#2D2742]"
                  strokeWidth="10"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  className="stroke-[#7B5CFA] dark:stroke-[#9A80FF]"
                  strokeWidth="10"
                  strokeDasharray={`${ringDash} ${ringCircumference}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="tabular-nums-mono text-base font-bold text-[#1A1826] dark:text-[#F4F2FA]">
                  {savingsPct}%
                </span>
                <span className="text-[10px] text-[#6E6A7C] dark:text-[#9D97B0] leading-none">
                  Saved
                </span>
              </div>
            </div>

            {/* Right Metrics Stack */}
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <p className="text-[11px] font-medium text-[#6E6A7C] dark:text-[#9D97B0]">
                  Current Balance
                </p>
                <p
                  className={`tabular-nums-mono text-xl font-bold tracking-tight truncate ${
                    currentBalance < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-[#1A1826] dark:text-[#F4F2FA]'
                  }`}
                >
                  {formatINR(currentBalance)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-[#ECE7F6] dark:border-[#2D2742]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[11px] text-[#6E6A7C] dark:text-[#9D97B0]">
                    <ArrowDownLeft className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Income</span>
                  </div>
                  <p className="tabular-nums-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 truncate mt-0.5">
                    {formatINR(totalIncome)}
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[11px] text-[#6E6A7C] dark:text-[#9D97B0]">
                    <ArrowUpRight className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>Expenses</span>
                  </div>
                  <p className="tabular-nums-mono text-xs font-bold text-[#1A1826] dark:text-[#F4F2FA] truncate mt-0.5">
                    {formatINR(paidExpenses)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {pendingList.length > 0 && (
          <button
            type="button"
            onClick={onOpenPendingDues}
            className="w-full min-h-[48px] rounded-[20px] bg-[#FFEBD6] dark:bg-amber-950/50 border border-[#F8D4AF] dark:border-amber-800/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:opacity-95 transition-opacity"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="w-4 h-4 text-[#9A4D12] dark:text-amber-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#663108] dark:text-amber-200 truncate">
                  {pendingList.length} Pending Payment{pendingList.length > 1 ? 's' : ''} Due
                </p>
                <p className="text-[11px] text-[#9A4D12] dark:text-amber-300 tabular-nums-mono">
                  {formatINR(pendingTotal)} awaiting settlement
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#9A4D12] dark:text-amber-400 shrink-0" />
          </button>
        )}
      </section>

      {/* 3. BELOW MONTHLY SUMMARY: Task Status (Pending / Completed / Urgent) with Content */}
      <section aria-label="Task status summary and content" className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-[15px] font-bold text-[#1A1826] dark:text-[#F4F2FA]">
            Tasks Status
          </h2>
          <button
            type="button"
            onClick={onOpenTasksList}
            className="text-xs font-semibold text-[#7B5CFA] dark:text-[#A992FF] hover:underline min-h-[36px] px-2 flex items-center"
          >
            View All
          </button>
        </div>

        {/* Status Tabs Row (Matching Screen 1 Lime-Green Active Tab + Clean Inactive Tabs) */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setStatusTab('pending')}
            className={`min-h-[42px] px-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              statusTab === 'pending'
                ? 'bg-[#DDF272] dark:bg-[#C9E85B] text-[#1D260C] shadow-sm'
                : 'bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
            }`}
          >
            <span className="tabular-nums-mono font-bold">{openTasks.length}</span>
            <span>Pending</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusTab('completed')}
            className={`min-h-[42px] px-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              statusTab === 'completed'
                ? 'bg-[#DDF272] dark:bg-[#C9E85B] text-[#1D260C] shadow-sm'
                : 'bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
            }`}
          >
            <span className="tabular-nums-mono font-bold">{completedTasks.length}</span>
            <span>Completed</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusTab('urgent')}
            className={`min-h-[42px] px-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              statusTab === 'urgent'
                ? 'bg-[#DDF272] dark:bg-[#C9E85B] text-[#1D260C] shadow-sm'
                : 'bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
            }`}
          >
            <span className="tabular-nums-mono font-bold">{urgentTasks.length}</span>
            <span>Urgent</span>
          </button>
        </div>

        {/* Task Content Cards */}
        {displayedTasks.length === 0 ? (
          <div className="rounded-[26px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-5 card-shadow text-center">
            <div className="w-10 h-10 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center mx-auto mb-2.5">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">
              {statusTab === 'completed'
                ? 'No completed tasks yet'
                : statusTab === 'urgent'
                  ? 'No urgent tasks right now'
                  : 'No pending tasks'}
            </p>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1">
              Tap Task Creation above to add a one-time or monthly recurring task.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayedTasks.slice(0, 5).map((task) => {
              const delta = getDeadlineDeltaText(task.deadline);
              const isClosed = task.status === 'closed';
              return (
                <div
                  key={task.id}
                  className="rounded-[26px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-4 card-shadow space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6E6A7C] dark:text-[#9D97B0]">
                        <span className={priorityTextColor(task.priority)}>
                          {task.priority} Priority
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                      </div>
                      <h3 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] mt-1 truncate">
                        {task.title}
                      </h3>
                      {task.notes && (
                        <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1 line-clamp-2 leading-relaxed">
                          {task.notes}
                        </p>
                      )}
                      <div className="flex items-center gap-1.5 text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1.5">
                        {isClosed ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-[#1D6B3A] dark:text-emerald-400 shrink-0" />
                            <span className="text-[#1D6B3A] dark:text-emerald-400 font-medium">
                              Completed · Closed {task.closedAt.slice(0, 10)}
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span className={delta.isUrgentSoon ? 'text-[#B42336] dark:text-rose-400 font-medium' : ''}>
                              {delta.label}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {task.billAmount > 0 && (
                      <span className="tabular-nums-mono text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] shrink-0">
                        {formatINR(task.billAmount)}
                      </span>
                    )}
                  </div>

                  {!isClosed && (
                    <div className="flex items-center gap-2 pt-2 border-t border-[#F0ECF8] dark:border-[#272338]">
                      {task.billAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => onPayTask(task)}
                          className="flex-1 min-h-[42px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Pay
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={closingId === task.id}
                        onClick={() => void handleQuickClose(task.id)}
                        className="flex-1 min-h-[42px] rounded-2xl bg-[#EFEAFF] hover:bg-[#E4DCFF] dark:bg-[#271F45] dark:hover:bg-[#322859] text-[#5B3EE6] dark:text-[#C4B5FD] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 active:scale-[0.98]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {closingId === task.id ? 'Closing...' : 'Complete'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
