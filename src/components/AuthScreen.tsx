import { CalendarSync, CheckCircle2, Moon, ShieldCheck, Sun, Wallet } from 'lucide-react';

interface AuthScreenProps {
  onSignIn: () => void;
  authError?: string;
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function AuthScreen({ onSignIn, authError, themeMode, onToggleTheme }: AuthScreenProps) {
  return (
    <div className="min-h-full flex flex-col justify-between p-6">
      <div className="pt-4">
        <div className="flex items-start justify-between gap-3 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-[#7B5CFA] dark:bg-[#8B6EFF] text-white flex items-center justify-center shadow-lg shadow-[#7B5CFA]/30">
            <Wallet className="w-7 h-7" />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={themeMode === 'dark' ? 'Switch to Day mode' : 'Switch to Night mode'}
              className="min-h-[40px] min-w-[40px] rounded-full bg-white dark:bg-[#171522] border border-[#E6E1F3] dark:border-[#272338] flex items-center justify-center text-[#1A1826] dark:text-[#F4F2FA]"
            >
              {themeMode === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#7B5CFA]" />
              )}
            </button>
          </div>
        </div>
        <h1 className="font-display text-[28px] leading-tight font-extrabold text-[#1A1826] dark:text-[#F4F2FA] tracking-tight mb-2">
          Make Every Day Productive
        </h1>
        <p className="text-sm text-[#6E6A7C] dark:text-[#9D97B0] leading-relaxed">
          Track income, scan & pay via UPI, and automate monthly tasks in one private mobile planner.
        </p>
      </div>

      <div className="space-y-3 my-6">
        <div className="rounded-[24px] bg-white/95 dark:bg-[#171522] border border-[#EFEBF8] dark:border-[#272338] p-4 card-shadow flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA]">
              Income & UPI Checkout
            </h2>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5 leading-relaxed">
              Live monthly summary, direct UPI app launch, and Pay Later tracking.
            </p>
          </div>
        </div>

        <div className="rounded-[24px] bg-white/95 dark:bg-[#171522] border border-[#EFEBF8] dark:border-[#272338] p-4 card-shadow flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[#DDF272] dark:bg-[#2F3B12] text-[#1D260C] dark:text-[#DDF272] flex items-center justify-center shrink-0">
            <CalendarSync className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA]">
              Monthly Auto-Raise Tasks
            </h2>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5 leading-relaxed">
              Priority deadlines, recurring schedules, and instant Pay & Approve closure.
            </p>
          </div>
        </div>

        <div className="rounded-[24px] bg-white/95 dark:bg-[#171522] border border-[#EFEBF8] dark:border-[#272338] p-4 card-shadow flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[#E3F6E8] dark:bg-[#143021] text-[#1D6B3A] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA]">
              Private Cloud Persistence
            </h2>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5 leading-relaxed">
              Owner-only Firestore collections with offline sync and zero personal name clutter.
            </p>
          </div>
        </div>
      </div>

      <div className="pb-4 space-y-3">
        {authError && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            {authError}
          </div>
        )}
        <button
          type="button"
          onClick={onSignIn}
          className="w-full min-h-[48px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] dark:hover:bg-[#7B5CFA] text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-[#7B5CFA]/25 active:scale-[0.98] transition-all"
        >
          <CheckCircle2 className="w-4 h-4" />
          Continue with Google
        </button>
        <p className="text-[11px] text-center text-[#6E6A7C] dark:text-[#9D97B0]">
          Encrypted private cloud sync via Google Sign-In.
        </p>
      </div>
    </div>
  );
}
