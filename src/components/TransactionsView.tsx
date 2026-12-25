import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  QrCode,
  Search,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  ActiveUpiCheckout,
  BLUEPRINT_LIMITS,
  PaymentMethod,
  PrefillExpenseDraft,
  TransactionRecord,
  UpiApp,
} from '../types';
import {
  buildUpiDeepLink,
  formatDateReadable,
  formatINR,
  getTodayISO,
} from '../utils/formatters';

export type TransactionsSection = 'income' | 'expenditures' | 'pending' | 'history';

const STORAGE_UPI_DRAFT_KEY = 'taskledger_upi_draft';
const INCOME_PRESETS = ['Salary', 'Freelance', 'Business', 'Bonus', 'Rental', 'Refund'];

const UPI_APPS: {
  id: UpiApp;
  label: string;
  badgeText: string;
  badgeBg: string;
}[] = [
  { id: 'GPay', label: 'Google Pay', badgeText: 'G', badgeBg: 'bg-blue-600 text-white' },
  { id: 'PhonePe', label: 'PhonePe', badgeText: 'Pe', badgeBg: 'bg-purple-700 text-white' },
  { id: 'Paytm', label: 'Paytm', badgeText: 'Pm', badgeBg: 'bg-sky-500 text-white' },
  { id: 'BHIM', label: 'BHIM UPI', badgeText: 'B', badgeBg: 'bg-emerald-600 text-white' },
];

interface TransactionsViewProps {
  initialSection?: TransactionsSection;
  defaultUpiId: string;
  prefillDraft: PrefillExpenseDraft | null;
  onClearPrefill: () => void;
  transactions: TransactionRecord[];
  onAddIncome: (input: {
    title: string;
    category: string;
    amount: number;
    date: string;
    description?: string;
  }) => Promise<string>;
  onAddExpense: (input: {
    title: string;
    category: string;
    amount: number;
    date: string;
    description?: string;
    paymentMethod: Exclude<PaymentMethod, 'Income'>;
    dueDate?: string;
    upiId?: string;
    upiApp?: UpiApp | '';
    linkedTaskId?: string;
  }) => Promise<string>;
  onSettlePending: (input: {
    txId: string;
    paymentMethod: 'Cash' | 'Card' | 'UPI' | 'Net Banking';
    upiApp?: UpiApp | '';
    upiId?: string;
    linkedTaskId?: string;
  }) => Promise<void>;
  onDeleteTransaction: (txId: string) => Promise<void>;
}

export function TransactionsView({
  initialSection = 'income',
  defaultUpiId,
  prefillDraft,
  onClearPrefill,
  transactions,
  onAddIncome,
  onAddExpense,
  onSettlePending,
  onDeleteTransaction,
}: TransactionsViewProps) {
  const [section, setSection] = useState<TransactionsSection>(initialSection);

  // Income State
  const [incTitle, setIncTitle] = useState('');
  const [incAmount, setIncAmount] = useState('');
  const [incDate, setIncDate] = useState(getTodayISO());
  const [incSubmitting, setIncSubmitting] = useState(false);

  // Expenditure State
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState('General');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(getTodayISO());
  const [expDescription, setExpDescription] = useState('');
  const [payVia, setPayVia] = useState<Exclude<PaymentMethod, 'Income'>>('Cash');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [taskUpiId, setTaskUpiId] = useState('');
  const [linkedTaskId, setLinkedTaskId] = useState('');
  const [expSubmitting, setExpSubmitting] = useState(false);

  // Feedback Banner
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // UPI Draft Checkout Sheet (Nothing saved to Firestore until confirmed!)
  const [checkout, setCheckout] = useState<ActiveUpiCheckout | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem(STORAGE_UPI_DRAFT_KEY);
      return raw ? (JSON.parse(raw) as ActiveUpiCheckout) : null;
    } catch {
      return null;
    }
  });
  const [confirmingCheckout, setConfirmingCheckout] = useState(false);
  const [returnedFromUpi, setReturnedFromUpi] = useState(false);

  // Pending Settlement State
  const [settlingTxId, setSettlingTxId] = useState<string | null>(null);
  const [settleMethod, setSettleMethod] = useState<'Cash' | 'Card' | 'UPI' | 'Net Banking'>('UPI');

  // History State
  const [searchQuery, setSearchQuery] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'income' | 'expenses' | 'pending'>('all');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (checkout) {
        window.sessionStorage.setItem(STORAGE_UPI_DRAFT_KEY, JSON.stringify(checkout));
      } else {
        window.sessionStorage.removeItem(STORAGE_UPI_DRAFT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [checkout]);

  useEffect(() => {
    if (prefillDraft) {
      setSection('expenditures');
      setExpTitle(prefillDraft.title);
      setExpCategory(prefillDraft.category || 'Bills');
      setExpAmount(prefillDraft.amount);
      setExpDescription(prefillDraft.description);
      setTaskUpiId(prefillDraft.upiId || '');
      setLinkedTaskId(prefillDraft.linkedTaskId);
      setPayVia('UPI');
    }
  }, [prefillDraft]);

  // Detect return from GPay / PhonePe / Paytm / BHIM to highlight confirmation sheet
  useEffect(() => {
    if (!checkout) return;

    const markReturned = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - checkout.launchedAt < 500) return;
      setReturnedFromUpi(true);
    };

    document.addEventListener('visibilitychange', markReturned);
    window.addEventListener('focus', markReturned);
    return () => {
      document.removeEventListener('visibilitychange', markReturned);
      window.removeEventListener('focus', markReturned);
    };
  }, [checkout]);

  const { pendingDues, pendingSum, netBalance } = useMemo(() => {
    const dues = transactions.filter((t) => t.type === 'expense' && t.status === 'pending');
    let inc = 0;
    let exp = 0;
    for (const tx of transactions) {
      if (tx.type === 'income' && tx.status === 'paid') inc += tx.amount;
      if (tx.type === 'expense' && tx.status === 'paid') exp += tx.amount;
    }
    return {
      pendingDues: dues,
      pendingSum: dues.reduce((acc, d) => acc + d.amount, 0),
      netBalance: inc - exp,
    };
  }, [transactions]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (historyFilter === 'income' && tx.type !== 'income') return false;
      if (historyFilter === 'expenses' && (tx.type !== 'expense' || tx.status !== 'paid')) return false;
      if (historyFilter === 'pending' && tx.status !== 'pending') return false;
      if (!q) return true;
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.paymentMethod.toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q)
      );
    });
  }, [transactions, searchQuery, historyFilter]);

  const handleSubmitIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const num = Number(incAmount);
    if (!incTitle.trim()) {
      setFeedback({ kind: 'error', text: 'Please enter the purpose of income.' });
      return;
    }
    if (!Number.isFinite(num) || num <= 0 || num > BLUEPRINT_LIMITS.AMOUNT_MAX) {
      setFeedback({ kind: 'error', text: 'Please enter a valid positive INR amount.' });
      return;
    }

    setIncSubmitting(true);
    try {
      await onAddIncome({
        title: incTitle.trim(),
        category: INCOME_PRESETS.includes(incTitle.trim()) ? incTitle.trim() : 'Income',
        amount: num,
        date: incDate,
      });
      setFeedback({
        kind: 'success',
        text: `Income "${incTitle.trim()}" (${formatINR(num)}) recorded.`,
      });
      setIncTitle('');
      setIncAmount('');
      setIncDate(getTodayISO());
    } finally {
      setIncSubmitting(false);
    }
  };

  const resetExpenseForm = () => {
    setExpTitle('');
    setExpCategory('General');
    setExpAmount('');
    setExpDate(getTodayISO());
    setExpDescription('');
    setTaskUpiId('');
    setLinkedTaskId('');
    onClearPrefill();
  };

  const handleSubmitStandardExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (payVia === 'UPI') {
      setFeedback({ kind: 'error', text: 'Tap GPay, PhonePe, Paytm, or BHIM below to open UPI.' });
      return;
    }
    const num = Number(expAmount);
    if (!expTitle.trim()) {
      setFeedback({ kind: 'error', text: 'Please enter what kind of expense this is.' });
      return;
    }
    if (!Number.isFinite(num) || num <= 0 || num > BLUEPRINT_LIMITS.AMOUNT_MAX) {
      setFeedback({ kind: 'error', text: 'Please enter a valid positive INR amount.' });
      return;
    }

    setExpSubmitting(true);
    try {
      await onAddExpense({
        title: expTitle.trim(),
        category: expCategory.trim() || 'General',
        amount: num,
        date: expDate,
        description: expDescription.trim(),
        paymentMethod: payVia,
        dueDate: payVia === 'Pay Later' ? dueDate : '',
        linkedTaskId,
      });
      setFeedback({
        kind: 'success',
        text:
          payVia === 'Pay Later'
            ? `Saved "${expTitle.trim()}" (${formatINR(num)}) to Pending Payments.`
            : `Recorded "${expTitle.trim()}" (${formatINR(num)}) via ${payVia}.`,
      });
      resetExpenseForm();
    } finally {
      setExpSubmitting(false);
    }
  };

  const launchUpiDeepLink = (url: string, amountNum: number) => {
    // Copy exact amount so user can quickly type/paste it in UPI scanner
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(String(amountNum)).catch(() => {});
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleTapUpiApp = (app: UpiApp) => {
    setFeedback(null);
    const num = Number(expAmount);
    if (!expTitle.trim()) {
      setFeedback({ kind: 'error', text: 'Enter expense name before opening UPI app.' });
      return;
    }
    if (!Number.isFinite(num) || num <= 0 || num > BLUEPRINT_LIMITS.AMOUNT_MAX) {
      setFeedback({ kind: 'error', text: 'Enter a valid amount before opening UPI app.' });
      return;
    }

    const targetUpi = (taskUpiId || defaultUpiId || '').trim();
    const deepLink = buildUpiDeepLink(app, targetUpi, num, expTitle.trim());

    // Store ONLY as local draft — nothing written to Firestore unless payment is completed!
    setReturnedFromUpi(false);
    setCheckout({
      title: expTitle.trim(),
      category: expCategory.trim() || 'General',
      amount: num,
      date: expDate,
      description: expDescription.trim(),
      upiApp: app,
      upiId: targetUpi,
      deepLink,
      linkedTaskId,
      launchedAt: Date.now(),
    });
    launchUpiDeepLink(deepLink, num);
  };

  const handleSettleWithUpiApp = (tx: TransactionRecord, app: UpiApp) => {
    const targetUpi = (tx.upiId || defaultUpiId || '').trim();
    const deepLink = buildUpiDeepLink(app, targetUpi, tx.amount, tx.title);
    setReturnedFromUpi(false);
    setCheckout({
      existingTxId: tx.id,
      title: tx.title,
      category: tx.category,
      amount: tx.amount,
      date: tx.date,
      description: tx.description,
      upiApp: app,
      upiId: targetUpi,
      deepLink,
      linkedTaskId: tx.linkedTaskId,
      launchedAt: Date.now(),
    });
    setSettlingTxId(null);
    launchUpiDeepLink(deepLink, tx.amount);
  };

  const handleConfirmCheckoutCompleted = async () => {
    if (!checkout) return;
    setConfirmingCheckout(true);
    try {
      if (checkout.existingTxId) {
        await onSettlePending({
          txId: checkout.existingTxId,
          paymentMethod: 'UPI',
          upiApp: checkout.upiApp,
          upiId: checkout.upiId,
          linkedTaskId: checkout.linkedTaskId,
        });
      } else {
        await onAddExpense({
          title: checkout.title,
          category: checkout.category,
          amount: checkout.amount,
          date: checkout.date,
          description: checkout.description,
          paymentMethod: 'UPI',
          upiId: checkout.upiId,
          upiApp: checkout.upiApp,
          linkedTaskId: checkout.linkedTaskId,
        });
      }
      setFeedback({
        kind: 'success',
        text: `Recorded "${checkout.title}" (${formatINR(checkout.amount)}) via ${checkout.upiApp}.`,
      });
      setCheckout(null);
      setReturnedFromUpi(false);
      resetExpenseForm();
    } finally {
      setConfirmingCheckout(false);
    }
  };

  const handleDiscardIncompleteCheckout = () => {
    if (!checkout) return;
    setFeedback({
      kind: 'error',
      text: `Payment not completed — "${checkout.title}" was not recorded.`,
    });
    setCheckout(null);
    setReturnedFromUpi(false);
  };

  const handleDeleteTx = async (tx: TransactionRecord) => {
    await onDeleteTransaction(tx.id);
    setFeedback({
      kind: 'success',
      text: `Deleted "${tx.title}" (${formatINR(tx.amount)}).`,
    });
  };

  return (
    <div className="p-4 pb-6 space-y-4">
      {/* Frosted Lavender Summary Header */}
      <div className="rounded-[26px] bg-white/85 dark:bg-[#1B172A]/90 backdrop-blur-md border border-white/90 dark:border-[#2E2846] p-4 card-shadow flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-full bg-[#7B5CFA] dark:bg-[#8B6EFF] text-white flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#6E6A7C] dark:text-[#9D97B0]">
              All-Time Net Balance
            </p>
            <p className="tabular-nums-mono text-lg font-bold text-[#1A1826] dark:text-[#F4F2FA] truncate">
              {formatINR(netBalance)}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] text-[#6E6A7C] dark:text-[#9D97B0]">Pending Dues</p>
          <p className="tabular-nums-mono text-sm font-bold text-[#9A4D12] dark:text-amber-400">
            {formatINR(pendingSum)}
          </p>
        </div>
      </div>

      {/* Mode Switcher Row */}
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            { id: 'income', label: 'Income', icon: ArrowDownLeft, count: null },
            { id: 'expenditures', label: 'Expenses', icon: ArrowUpRight, count: null },
            { id: 'pending', label: 'Pending', icon: Clock, count: pendingDues.length },
            { id: 'history', label: 'History', icon: History, count: transactions.length },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setFeedback(null);
              }}
              className={`min-h-[44px] px-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#DDF272] dark:bg-[#C9E85B] text-[#1D260C] shadow-sm'
                  : 'bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
              {item.count !== null && item.count > 0 && (
                <span className="tabular-nums-mono text-[10px] opacity-80">
                  ({item.count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
            feedback.kind === 'success'
              ? 'bg-[#E3F6E8] dark:bg-[#143021] border border-[#C6EBD0] dark:border-[#1E4A32] text-[#1D6B3A] dark:text-[#6EE7B7]'
              : 'bg-[#FFE2E5] dark:bg-rose-950/50 border border-[#FBC4CA] dark:border-rose-800 text-[#B42336] dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. INCOME SECTION */}
      {section === 'income' && (
        <form
          onSubmit={handleSubmitIncome}
          className="rounded-[28px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-4 card-shadow space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-bold text-[#1A1826] dark:text-[#F4F2FA]">
              Record Income
            </h2>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5">
              Updates Monthly Summary balance and Total Income immediately.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="income-purpose" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
              Purpose of Income
            </label>
            <input
              id="income-purpose"
              type="text"
              maxLength={BLUEPRINT_LIMITS.TX_TITLE_MAX}
              placeholder="e.g., Monthly Salary, Client Invoice"
              value={incTitle}
              onChange={(e) => setIncTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm text-[#1A1826] dark:text-[#F4F2FA] placeholder:text-[#8E899E] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {INCOME_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setIncTitle(preset)}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-medium border transition-colors ${
                    incTitle === preset
                      ? 'bg-[#EFEAFF] dark:bg-[#271F45] border-[#7B5CFA] text-[#5B3EE6] dark:text-[#C4B5FD]'
                      : 'bg-[#F6F4FA] dark:bg-[#110F1A] border-[#E6E1F3] dark:border-[#272338] text-[#6E6A7C] dark:text-[#9D97B0] hover:border-[#7B5CFA]/40'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="income-amount" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                Amount (₹)
              </label>
              <input
                id="income-amount"
                type="number"
                step="0.01"
                min="1"
                max={BLUEPRINT_LIMITS.AMOUNT_MAX}
                placeholder="0.00"
                value={incAmount}
                onChange={(e) => setIncAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="income-date" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                Date of Received
              </label>
              <input
                id="income-date"
                type="date"
                value={incDate}
                onChange={(e) => setIncDate(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3 text-xs tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={incSubmitting}
            className="w-full min-h-[48px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] text-white font-semibold text-sm shadow-md shadow-[#7B5CFA]/25 transition-all disabled:opacity-50 active:scale-[0.98]"
          >
            {incSubmitting ? 'Saving...' : 'Submit Income'}
          </button>
        </form>
      )}

      {/* 2. EXPENDITURES SECTION */}
      {section === 'expenditures' && (
        <form
          onSubmit={handleSubmitStandardExpense}
          className="rounded-[28px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-4 card-shadow space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-bold text-[#1A1826] dark:text-[#F4F2FA]">
              Record Expenditure
            </h2>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5">
              Pay via Cash, Card, Net Banking, Pay Later, or open a UPI scanner app.
            </p>
          </div>

          {linkedTaskId && (
            <div className="rounded-2xl bg-[#EFEAFF] dark:bg-[#241C42] border border-[#DDD3FF] dark:border-[#392E66] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#5B3EE6] dark:text-[#C4B5FD]">
                  Pay & Approve Linked Task
                </p>
                <p className="text-[11px] text-[#6E6A7C] dark:text-[#B9B0DC] truncate">
                  Completing this payment permanently closes the task.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLinkedTaskId('');
                  setTaskUpiId('');
                  onClearPrefill();
                }}
                className="text-xs font-semibold text-[#1A1826] dark:text-[#F4F2FA] hover:underline shrink-0"
              >
                Unlink
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="exp-title" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
              What Kind of Expense
            </label>
            <input
              id="exp-title"
              type="text"
              maxLength={BLUEPRINT_LIMITS.TX_TITLE_MAX}
              placeholder="e.g., Electricity Bill, Groceries, Internet"
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm text-[#1A1826] dark:text-[#F4F2FA] placeholder:text-[#8E899E] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="exp-amount" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                Amount (₹)
              </label>
              <input
                id="exp-amount"
                type="number"
                step="0.01"
                min="1"
                max={BLUEPRINT_LIMITS.AMOUNT_MAX}
                placeholder="0.00"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="exp-date" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                Date
              </label>
              <input
                id="exp-date"
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3 text-xs tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="exp-category" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                Category
              </label>
              <select
                id="exp-category"
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3 text-sm text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
              >
                <option value="General">General</option>
                <option value="Utilities">Utilities</option>
                <option value="Housing">Housing</option>
                <option value="Groceries">Groceries</option>
                <option value="Bills">Bills</option>
                <option value="Travel">Travel</option>
                <option value="Health">Health</option>
                <option value="Shopping">Shopping</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="exp-payvia" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                Pay Via
              </label>
              <select
                id="exp-payvia"
                value={payVia}
                onChange={(e) => setPayVia(e.target.value as Exclude<PaymentMethod, 'Income'>)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3 text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
              >
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="UPI">UPI</option>
                <option value="Net Banking">Net Banking</option>
                <option value="Pay Later">Pay Later</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-desc" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
              Description (Optional)
            </label>
            <input
              id="exp-desc"
              type="text"
              maxLength={BLUEPRINT_LIMITS.TX_DESC_MAX}
              placeholder="Optional note or reference"
              value={expDescription}
              onChange={(e) => setExpDescription(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm text-[#1A1826] dark:text-[#F4F2FA] placeholder:text-[#8E899E] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
            />
          </div>

          {payVia === 'Pay Later' && (
            <div className="rounded-2xl bg-[#FFEBD6] dark:bg-amber-950/40 border border-[#F8D4AF] dark:border-amber-800/60 p-3 space-y-1.5">
              <label htmlFor="exp-duedate" className="block text-xs font-semibold text-[#663108] dark:text-amber-200">
                Pending Due Date
              </label>
              <input
                id="exp-duedate"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white dark:bg-[#110F1A] border border-[#F8D4AF] dark:border-amber-800 px-3 text-xs tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none"
              />
            </div>
          )}

          {payVia === 'UPI' ? (
            <div className="rounded-[24px] bg-[#EFEAFF]/75 dark:bg-[#221B3D] border border-[#DDD3FF] dark:border-[#392E66] p-3.5 space-y-3">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#7B5CFA] dark:text-[#A992FF] shrink-0" />
                <p className="text-xs font-semibold text-[#3C2885] dark:text-[#DCD4FF]">
                  Tap a UPI app to open & scan QR — records only after you complete payment
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {UPI_APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    disabled={expSubmitting}
                    onClick={() => handleTapUpiApp(app.id)}
                    className="min-h-[54px] rounded-2xl bg-white dark:bg-[#171522] border border-[#E6E1F3] dark:border-[#272338] hover:border-[#7B5CFA] px-3 py-2 text-left flex items-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-50"
                  >
                    <span className={`w-9 h-9 rounded-full ${app.badgeBg} font-display text-xs font-bold flex items-center justify-center shrink-0`}>
                      {app.badgeText}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#1A1826] dark:text-[#F4F2FA] truncate">
                        {app.label}
                      </p>
                      <p className="text-[10px] text-[#6E6A7C] dark:text-[#9D97B0] truncate">
                        Open &amp; Scan
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              type="submit"
              disabled={expSubmitting}
              className="w-full min-h-[48px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] text-white font-semibold text-sm shadow-md shadow-[#7B5CFA]/25 transition-all disabled:opacity-50 active:scale-[0.98]"
            >
              {expSubmitting
                ? 'Recording...'
                : payVia === 'Pay Later'
                  ? 'Save to Pending Payments'
                  : `Submit Expense (${payVia})`}
            </button>
          )}
        </form>
      )}

      {/* Quick Recent Transactions + Delete (Always easy to access under Income / Expenditures) */}
      {(section === 'income' || section === 'expenditures') && transactions.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display text-xs font-bold text-[#6E6A7C] dark:text-[#9D97B0]">
              Recent Transactions
            </h3>
            <button
              type="button"
              onClick={() => setSection('history')}
              className="text-xs font-semibold text-[#7B5CFA] dark:text-[#A992FF] hover:underline"
            >
              View All
            </button>
          </div>
          <div className="rounded-[24px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] card-shadow divide-y divide-[#F0ECF8] dark:divide-[#272338] overflow-hidden">
            {transactions.slice(0, 4).map((tx) => {
              const isIncome = tx.type === 'income';
              const isPending = tx.status === 'pending';
              return (
                <div key={tx.id} className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1A1826] dark:text-[#F4F2FA] truncate">
                      {tx.title}
                    </p>
                    <p className="text-[11px] text-[#6E6A7C] dark:text-[#9D97B0] truncate">
                      {formatDateReadable(tx.date)} · {tx.upiApp || tx.paymentMethod}
                      {isPending ? ' · Pending' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`tabular-nums-mono text-xs font-bold ${
                        isIncome
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isPending
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-[#1A1826] dark:text-[#F4F2FA]'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete ${tx.title}`}
                      onClick={() => void handleDeleteTx(tx)}
                      className="min-h-[36px] min-w-[36px] rounded-xl text-[#8E899E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. PENDING DUES SECTION */}
      {section === 'pending' && (
        <div className="space-y-3">
          {pendingDues.length === 0 ? (
            <div className="rounded-[28px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-6 card-shadow text-center">
              <div className="w-11 h-11 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">No pending payments</p>
              <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1">
                Pay Later dues appear here until settled or deleted.
              </p>
            </div>
          ) : (
            pendingDues.map((tx) => {
              const isSettling = settlingTxId === tx.id;
              return (
                <div
                  key={tx.id}
                  className="rounded-[26px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-4 card-shadow space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] truncate">
                        {tx.title}
                      </h3>
                      <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5">
                        {tx.paymentMethod}
                        {tx.dueDate ? ` · Due ${formatDateReadable(tx.dueDate)}` : ` · Logged ${formatDateReadable(tx.date)}`}
                      </p>
                    </div>
                    <span className="tabular-nums-mono text-sm font-bold text-[#9A4D12] dark:text-amber-400 shrink-0">
                      {formatINR(tx.amount)}
                    </span>
                  </div>

                  {!isSettling ? (
                    <div className="flex items-center gap-2 pt-1 border-t border-[#F0ECF8] dark:border-[#272338]">
                      <button
                        type="button"
                        onClick={() => {
                          setSettlingTxId(tx.id);
                          setSettleMethod('UPI');
                        }}
                        className="flex-1 min-h-[44px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] text-white text-xs font-semibold transition-colors"
                      >
                        Settle Payment
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${tx.title}`}
                        onClick={() => void handleDeleteTx(tx)}
                        className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#6E6A7C] dark:text-[#9D97B0] hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] p-3 space-y-2.5 border border-[#E6E1F3] dark:border-[#272338]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1A1826] dark:text-[#F4F2FA]">Settle via</span>
                        <button
                          type="button"
                          onClick={() => setSettlingTxId(null)}
                          className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] hover:underline"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {(['UPI', 'Cash', 'Card', 'Net Banking'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setSettleMethod(m)}
                            className={`min-h-[36px] rounded-xl text-[11px] font-semibold border transition-colors ${
                              settleMethod === m
                                ? 'bg-[#7B5CFA] border-[#7B5CFA] text-white'
                                : 'bg-white dark:bg-[#171522] border-[#E6E1F3] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
                            }`}
                          >
                            {m === 'Net Banking' ? 'Bank' : m}
                          </button>
                        ))}
                      </div>

                      {settleMethod === 'UPI' ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          {UPI_APPS.map((app) => (
                            <button
                              key={app.id}
                              type="button"
                              onClick={() => handleSettleWithUpiApp(tx, app.id)}
                              className="min-h-[42px] rounded-xl bg-white dark:bg-[#171522] border border-[#E6E1F3] dark:border-[#272338] hover:border-[#7B5CFA] px-2.5 text-xs font-semibold text-[#1A1826] dark:text-[#F4F2FA] flex items-center justify-between"
                            >
                              <span>{app.label}</span>
                              <ExternalLink className="w-3 h-3 text-[#7B5CFA] dark:text-[#A992FF]" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            await onSettlePending({
                              txId: tx.id,
                              paymentMethod: settleMethod,
                              linkedTaskId: tx.linkedTaskId,
                            });
                            setSettlingTxId(null);
                            setFeedback({
                              kind: 'success',
                              text: `Settled "${tx.title}" via ${settleMethod}.`,
                            });
                          }}
                          className="w-full min-h-[44px] rounded-xl bg-[#7B5CFA] hover:bg-[#6845F5] text-white text-xs font-semibold"
                        >
                          Confirm Paid via {settleMethod}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 4. HISTORY SECTION */}
      {section === 'history' && (
        <div className="space-y-3">
          <div className="rounded-[24px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-3 card-shadow space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8E899E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                placeholder="Search title, category, or method..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[42px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] pl-9 pr-3 text-sm text-[#1A1826] dark:text-[#F4F2FA] placeholder:text-[#8E899E] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F6F4FA] dark:bg-[#110F1A]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'income', label: 'Income' },
                  { id: 'expenses', label: 'Expenses' },
                  { id: 'pending', label: 'Pending' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                    historyFilter === tab.id
                      ? 'bg-white dark:bg-[#7B5CFA] text-[#7B5CFA] dark:text-white shadow-sm'
                      : 'text-[#6E6A7C] dark:text-[#9D97B0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-[28px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-6 card-shadow text-center">
              <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">No matching transactions</p>
              <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1">
                Try another filter or record a new income or expense.
              </p>
            </div>
          ) : (
            <div className="rounded-[26px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] card-shadow divide-y divide-[#F0ECF8] dark:divide-[#272338] overflow-hidden">
              {filteredHistory.map((tx) => {
                const isIncome = tx.type === 'income';
                const isPending = tx.status === 'pending';
                return (
                  <div key={tx.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          isIncome
                            ? 'bg-[#E3F6E8] dark:bg-[#143021] text-[#1D6B3A] dark:text-[#6EE7B7]'
                            : isPending
                              ? 'bg-[#FFEBD6] dark:bg-amber-950/50 text-[#9A4D12] dark:text-amber-400'
                              : 'bg-[#F6F4FA] dark:bg-[#110F1A] text-[#6E6A7C] dark:text-[#9D97B0]'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : isPending ? (
                          <Clock className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA] truncate">
                          {tx.title}
                        </p>
                        <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5 truncate">
                          {formatDateReadable(tx.date)} · {tx.upiApp || tx.paymentMethod}
                          {isPending ? ' · Pending' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`tabular-nums-mono text-sm font-bold ${
                          isIncome
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isPending
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#1A1826] dark:text-[#F4F2FA]'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete ${tx.title}`}
                        onClick={() => void handleDeleteTx(tx)}
                        className="min-h-[38px] min-w-[38px] rounded-xl text-[#8E899E] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* UPI Checkout Sheet (Only writes to Firestore if completed!) */}
      {checkout && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/55 backdrop-blur-[2px]">
          <div className="bg-white dark:bg-[#171522] rounded-t-[30px] p-5 shadow-2xl space-y-4 border-t border-[#EAE5F5] dark:border-[#272338]">
            <div className="w-10 h-1.5 bg-[#DFD9EE] dark:bg-[#2F2A44] rounded-full mx-auto" />
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-bold text-[#1A1826] dark:text-[#F4F2FA]">
                  {returnedFromUpi ? `Returned from ${checkout.upiApp}` : `${checkout.upiApp} Opened`}
                </h3>
                <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5">
                  {checkout.title} ·{' '}
                  <span className="tabular-nums-mono font-bold text-[#1A1826] dark:text-[#F4F2FA]">
                    {formatINR(checkout.amount)}
                  </span>
                </p>
                <p className="text-[11px] text-[#7B5CFA] dark:text-[#C4B5FD] mt-0.5">
                  Amount copied to clipboard for quick entry after QR scan.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] p-3 flex items-center gap-2.5 text-xs text-[#6E6A7C] dark:text-[#9D97B0]">
              <Clock className="w-4 h-4 text-[#7B5CFA] dark:text-[#A992FF] shrink-0" />
              <span>
                Only confirm below if the payment succeeded. If cancelled or incomplete, tap Not Completed so nothing is saved.
              </span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={confirmingCheckout}
                onClick={() => void handleConfirmCheckoutCompleted()}
                className="w-full min-h-[48px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] text-white font-semibold text-sm disabled:opacity-50"
              >
                {confirmingCheckout ? 'Recording...' : 'Payment Completed — Record Now'}
              </button>
              <button
                type="button"
                disabled={confirmingCheckout}
                onClick={handleDiscardIncompleteCheckout}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] hover:bg-[#ECE8F6] dark:hover:bg-[#221E33] text-[#1A1826] dark:text-[#DDD9EC] font-semibold text-xs"
              >
                Not Completed — Don&apos;t Record
              </button>
              <a
                href={checkout.deepLink}
                className="block w-full text-center text-xs font-semibold text-[#7B5CFA] dark:text-[#A992FF] py-1.5"
              >
                Re-open {checkout.upiApp}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
