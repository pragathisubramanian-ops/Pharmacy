import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Trash2,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  PRIORITY_ORDER,
  RecurringTaskRule,
  TaskItem,
  TaskPriority,
} from '../types';
import {
  formatDateReadable,
  formatINR,
  getCurrentMonthKey,
  getDeadlineDeltaText,
  getTodayISO,
} from '../utils/formatters';

export type TasksSubView = 'list' | 'create' | 'rules';

interface TasksViewProps {
  initialSubView?: TasksSubView;
  tasks: TaskItem[];
  recurringRules: RecurringTaskRule[];
  onCreateOneTime: (input: {
    title: string;
    priority: TaskPriority;
    category: string;
    deadline: string;
    billAmount: number;
    payeeUpiId?: string;
    notes?: string;
  }) => Promise<string>;
  onCreateRecurringRule: (input: {
    title: string;
    priority: TaskPriority;
    category: string;
    triggerDay: number;
    startMonth: string;
    endMonth: string;
    billAmount: number;
    payeeUpiId?: string;
    notes?: string;
  }) => Promise<string>;
  onToggleRulePause: (ruleId: string, nextPaused: boolean) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
  onCloseTask: (taskId: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onPayTask: (task: TaskItem) => void;
  onSyncNow: () => Promise<{ raisedCount: number; alertsCount: number }>;
}

const PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

export function TasksView({
  initialSubView = 'list',
  tasks,
  recurringRules,
  onCreateOneTime,
  onCreateRecurringRule,
  onToggleRulePause,
  onDeleteRule,
  onCloseTask,
  onDeleteTask,
  onPayTask,
  onSyncNow,
}: TasksViewProps) {
  const [subView, setSubView] = useState<TasksSubView>(initialSubView);
  const [statusFilter, setStatusFilter] = useState<'open' | 'closed' | 'all'>('open');

  // Task Creation State
  const [mode, setMode] = useState<'one_time' | 'monthly'>('one_time');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [category, setCategory] = useState('Bills');
  const [deadline, setDeadline] = useState(getTodayISO());
  const [triggerDay, setTriggerDay] = useState('5');
  const [startMonth, setStartMonth] = useState(getCurrentMonthKey());
  const [endMonth, setEndMonth] = useState(`${new Date().getFullYear()}-12`);
  const [billAmount, setBillAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  const sortedTasks = useMemo(() => {
    return tasks
      .filter((t) => (statusFilter === 'all' ? true : t.status === statusFilter))
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
        const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        if (pDiff !== 0) return pDiff;
        return a.deadline.localeCompare(b.deadline);
      });
  }, [tasks, statusFilter]);

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');

    if (!title.trim()) {
      setErrorMsg('Please enter a task title.');
      return;
    }

    const parsedBill = billAmount.trim() ? Number(billAmount) : 0;
    if (!Number.isFinite(parsedBill) || parsedBill < 0 || parsedBill > BLUEPRINT_LIMITS.AMOUNT_MAX) {
      setErrorMsg('Bill amount must be 0 or a valid positive amount.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'one_time') {
        await onCreateOneTime({
          title: title.trim(),
          priority,
          category,
          deadline,
          billAmount: parsedBill,
          notes: notes.trim(),
        });
        setFeedback(`One-time task "${title.trim()}" created.`);
        setSubView('list');
      } else {
        if (endMonth < startMonth) {
          setErrorMsg('Up To Month must be the same as or after Start Month.');
          setSubmitting(false);
          return;
        }
        const dayNum = Math.min(28, Math.max(1, Math.round(Number(triggerDay) || 1)));
        await onCreateRecurringRule({
          title: title.trim(),
          priority,
          category,
          triggerDay: dayNum,
          startMonth,
          endMonth,
          billAmount: parsedBill,
          notes: notes.trim(),
        });
        setFeedback(`Monthly auto-raise rule "${title.trim()}" scheduled (Day ${dayNum}).`);
        setSubView('rules');
      }

      setTitle('');
      setBillAmount('');
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setFeedback('');
    try {
      const res = await onSyncNow();
      setFeedback(
        res.raisedCount > 0
          ? `Sync complete: raised ${res.raisedCount} monthly task${res.raisedCount > 1 ? 's' : ''}.`
          : 'Monthly rules checked — all active tasks for this month are up to date.'
      );
    } finally {
      setSyncing(false);
    }
  };

  const priorityClass = (p: TaskPriority) => {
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

  const priorityActiveButton = (p: TaskPriority) => {
    switch (p) {
      case 'Low':
        return 'bg-[#E3F6E8] dark:bg-[#143021] border-[#6EE7B7] text-[#1D6B3A] dark:text-[#6EE7B7]';
      case 'Medium':
        return 'bg-[#FFEBD6] dark:bg-amber-950/60 border-[#F8D4AF] text-[#9A4D12] dark:text-amber-300';
      case 'High':
        return 'bg-[#FFE2E5] dark:bg-rose-950/60 border-[#FBC4CA] text-[#B42336] dark:text-rose-300';
      case 'Urgent':
        return 'bg-[#7B5CFA] border-[#7B5CFA] text-white';
    }
  };

  return (
    <div className="p-4 pb-6 space-y-4">
      {/* Segmented Sub-View Bar */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => setSubView('list')}
          className={`min-h-[42px] rounded-full text-xs font-semibold transition-all ${
            subView === 'list'
              ? 'bg-[#DDF272] dark:bg-[#C9E85B] text-[#1D260C] shadow-sm'
              : 'bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
          }`}
        >
          Tasks ({tasks.filter((t) => t.status === 'open').length})
        </button>
        <button
          type="button"
          onClick={() => setSubView('create')}
          className={`min-h-[42px] rounded-full text-xs font-semibold transition-all flex items-center justify-center gap-1 ${
            subView === 'create'
              ? 'bg-[#7B5CFA] dark:bg-[#8B6EFF] text-white shadow-sm'
              : 'bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          Add New
        </button>
        <button
          type="button"
          onClick={() => setSubView('rules')}
          className={`min-h-[42px] rounded-full text-xs font-semibold transition-all ${
            subView === 'rules'
              ? 'bg-[#DDF272] dark:bg-[#C9E85B] text-[#1D260C] shadow-sm'
              : 'bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
          }`}
        >
          Monthly ({recurringRules.length})
        </button>
      </div>

      {feedback && (
        <div className="rounded-2xl bg-[#E3F6E8] dark:bg-[#143021] border border-[#C6EBD0] dark:border-[#1E4A32] px-3.5 py-2.5 text-xs font-medium text-[#1D6B3A] dark:text-[#6EE7B7]">
          {feedback}
        </div>
      )}

      {/* 1. ADD NEW TASK (Styled after Screen 3) */}
      {subView === 'create' && (
        <form
          onSubmit={handleSubmitTask}
          className="rounded-[28px] bg-white/95 dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-4 card-shadow space-y-4"
        >
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A]">
            <button
              type="button"
              onClick={() => setMode('one_time')}
              className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors ${
                mode === 'one_time'
                  ? 'bg-[#7B5CFA] dark:bg-[#8B6EFF] text-white shadow-sm'
                  : 'text-[#6E6A7C] dark:text-[#9D97B0]'
              }`}
            >
              One-Time Task
            </button>
            <button
              type="button"
              onClick={() => setMode('monthly')}
              className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors ${
                mode === 'monthly'
                  ? 'bg-[#7B5CFA] dark:bg-[#8B6EFF] text-white shadow-sm'
                  : 'text-[#6E6A7C] dark:text-[#9D97B0]'
              }`}
            >
              Monthly Auto-Raise
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-2xl bg-[#FFE2E5] dark:bg-rose-950/50 border border-[#FBC4CA] dark:border-rose-800 px-3 py-2 text-xs text-[#B42336] dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="task-title" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
              Task Title
            </label>
            <input
              id="task-title"
              type="text"
              maxLength={BLUEPRINT_LIMITS.TASK_TITLE_MAX}
              placeholder={mode === 'one_time' ? 'e.g., Pay Internet Bill' : 'e.g., Monthly Rent Payment'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm text-[#1A1826] dark:text-[#F4F2FA] placeholder:text-[#8E899E] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="task-notes" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
              Description
            </label>
            <textarea
              id="task-notes"
              rows={2}
              maxLength={BLUEPRINT_LIMITS.TASK_NOTES_MAX}
              placeholder="Notes, instructions, or bill details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] p-3 text-sm text-[#1A1826] dark:text-[#F4F2FA] placeholder:text-[#8E899E] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">Priority</span>
            <div className="grid grid-cols-4 gap-1.5">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`min-h-[40px] rounded-full text-xs font-semibold border transition-colors ${
                    priority === p
                      ? priorityActiveButton(p)
                      : 'bg-[#F6F4FA] dark:bg-[#110F1A] border-[#E6E1F3] dark:border-[#272338] text-[#1A1826] dark:text-[#DDD9EC]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="task-category" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                Category
              </label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3 text-sm text-[#1A1826] dark:text-[#F4F2FA] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
              >
                <option value="Bills">Bills</option>
                <option value="Utilities">Utilities</option>
                <option value="Housing">Housing</option>
                <option value="Personal">Personal</option>
                <option value="Work">Work</option>
                <option value="Health">Health</option>
              </select>
            </div>

            {mode === 'one_time' ? (
              <div className="space-y-1.5">
                <label htmlFor="task-deadline" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                  Due Date
                </label>
                <input
                  id="task-deadline"
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3 text-xs tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA]"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="task-trigger-day" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                  Trigger Day (1–28)
                </label>
                <input
                  id="task-trigger-day"
                  type="number"
                  min={1}
                  max={28}
                  value={triggerDay}
                  onChange={(e) => setTriggerDay(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA]"
                />
              </div>
            )}
          </div>

          {mode === 'monthly' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="task-start-month" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                  Start Month
                </label>
                <input
                  id="task-start-month"
                  type="month"
                  value={startMonth}
                  onChange={(e) => setStartMonth(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3 text-xs tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="task-end-month" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
                  Up To Month
                </label>
                <input
                  id="task-end-month"
                  type="month"
                  value={endMonth}
                  onChange={(e) => setEndMonth(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3 text-xs tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA]"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="task-bill" className="block text-xs font-semibold text-[#1A1826] dark:text-[#DDD9EC]">
              Bill Amount ₹ (Optional)
            </label>
            <input
              id="task-bill"
              type="number"
              step="0.01"
              min="0"
              max={BLUEPRINT_LIMITS.AMOUNT_MAX}
              placeholder="0"
              value={billAmount}
              onChange={(e) => setBillAmount(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm tabular-nums-mono text-[#1A1826] dark:text-[#F4F2FA]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] text-white font-semibold text-sm shadow-md shadow-[#7B5CFA]/25 transition-all disabled:opacity-50"
          >
            {submitting
              ? 'Saving...'
              : mode === 'one_time'
                ? 'Create Task'
                : 'Schedule Monthly Auto-Raise'}
          </button>
        </form>
      )}

      {/* 2. TASKS LIST */}
      {subView === 'list' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] card-shadow">
            {(['open', 'closed', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[36px] rounded-xl text-xs font-semibold capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-[#EFEAFF] dark:bg-[#271F45] text-[#5B3EE6] dark:text-[#C4B5FD]'
                    : 'text-[#6E6A7C] dark:text-[#9D97B0]'
                }`}
              >
                {st === 'closed' ? 'Completed' : st === 'open' ? 'Pending' : 'All'}
              </button>
            ))}
          </div>

          {sortedTasks.length === 0 ? (
            <div className="rounded-[28px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-6 card-shadow text-center">
              <div className="w-11 h-11 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">
                No {statusFilter === 'all' ? '' : statusFilter === 'closed' ? 'completed' : 'pending'} tasks
              </p>
              <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1">
                Tap Add New above to create a one-time task or monthly schedule.
              </p>
            </div>
          ) : (
            sortedTasks.map((task) => {
              const delta = getDeadlineDeltaText(task.deadline);
              const isClosed = task.status === 'closed';
              return (
                <div
                  key={task.id}
                  className={`rounded-[26px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-4 card-shadow space-y-2.5 ${
                    isClosed ? 'opacity-85' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isClosed && <Lock className="w-3.5 h-3.5 text-[#8E899E] shrink-0" />}
                        <h3 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] truncate">
                          {task.title}
                        </h3>
                      </div>
                      <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5">
                        <span className={priorityClass(task.priority)}>{task.priority}</span>
                        {' · '}
                        <span className={!isClosed && delta.isUrgentSoon ? 'text-[#B42336] dark:text-rose-400 font-medium' : ''}>
                          {isClosed ? `Closed ${task.closedAt.slice(0, 10)}` : delta.label}
                        </span>
                        {' · '}
                        <span>{task.category}</span>
                        {task.mode === 'monthly_instance' ? ' · Monthly' : ''}
                      </p>
                      {task.notes && (
                        <p className="text-xs text-[#6E6A7C] dark:text-[#B5AFC7] mt-1.5 leading-relaxed">
                          {task.notes}
                        </p>
                      )}
                    </div>
                    {task.billAmount > 0 && (
                      <span className="tabular-nums-mono text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] shrink-0">
                        {formatINR(task.billAmount)}
                      </span>
                    )}
                  </div>

                  {!isClosed ? (
                    <div className="flex items-center gap-2 pt-2 border-t border-[#F0ECF8] dark:border-[#272338]">
                      {task.billAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => onPayTask(task)}
                          className="flex-1 min-h-[44px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Pay &amp; Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onCloseTask(task.id)}
                        className="flex-1 min-h-[44px] rounded-2xl bg-[#EFEAFF] hover:bg-[#E4DCFF] dark:bg-[#271F45] text-[#5B3EE6] dark:text-[#C4B5FD] text-xs font-semibold"
                      >
                        Approve &amp; Close
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${task.title}`}
                        onClick={() => void onDeleteTask(task.id)}
                        className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#8E899E] hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-[#F0ECF8] dark:border-[#272338] flex items-center justify-between text-xs text-[#6E6A7C] dark:text-[#9D97B0]">
                      <span className="flex items-center gap-1 font-medium text-[#1D6B3A] dark:text-emerald-400">
                        <Lock className="w-3.5 h-3.5" />
                        Permanently closed
                      </span>
                      {task.linkedTxId && (
                        <span className="text-[11px] font-mono text-[#8E899E]">
                          Paid &amp; linked
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 3. RECURRING MONTHLY RULES */}
      {subView === 'rules' && (
        <div className="space-y-3">
          <div className="rounded-[26px] bg-gradient-to-br from-[#7B5CFA] to-[#5B3EE6] p-4 text-white flex items-center justify-between gap-3 shadow-md">
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                Monthly Auto-Raise
              </h2>
              <p className="text-xs text-purple-100/90 mt-0.5">
                Raises open tasks automatically during active months.
              </p>
            </div>
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleManualSync()}
              className="min-h-[42px] px-3.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
          </div>

          {recurringRules.length === 0 ? (
            <div className="rounded-[28px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-6 card-shadow text-center">
              <div className="w-11 h-11 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center mx-auto mb-3">
                <Repeat className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">No monthly rules yet</p>
              <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1">
                Switch to Add New and choose Monthly Auto-Raise to automate recurring bills.
              </p>
            </div>
          ) : (
            recurringRules.map((rule) => (
              <div
                key={rule.id}
                className="rounded-[26px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-4 card-shadow space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] truncate">
                      {rule.title}
                    </h3>
                    <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5">
                      <span className={priorityClass(rule.priority)}>{rule.priority}</span>
                      {' · '}Day {rule.triggerDay}
                      {' · '}
                      {rule.startMonth} to {rule.endMonth}
                    </p>
                    <p className="text-[11px] text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5">
                      Status: {rule.isPaused ? 'Paused' : 'Active'}
                      {rule.lastRaisedMonth ? ` · Last raised ${formatDateReadable(`${rule.lastRaisedMonth}-01`).slice(3)}` : ''}
                    </p>
                  </div>
                  {rule.billAmount > 0 && (
                    <span className="tabular-nums-mono text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA] shrink-0">
                      {formatINR(rule.billAmount)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#F0ECF8] dark:border-[#272338]">
                  <button
                    type="button"
                    onClick={() => void onToggleRulePause(rule.id, !rule.isPaused)}
                    className={`flex-1 min-h-[42px] rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      rule.isPaused
                        ? 'bg-[#7B5CFA] text-white'
                        : 'bg-[#FFEBD6] dark:bg-amber-950/50 text-[#9A4D12] dark:text-amber-300'
                    }`}
                  >
                    {rule.isPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete rule ${rule.title}`}
                    onClick={() => void onDeleteRule(rule.id)}
                    className="min-h-[42px] min-w-[42px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#8E899E] hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
