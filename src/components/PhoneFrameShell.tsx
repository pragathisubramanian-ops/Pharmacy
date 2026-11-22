import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  CheckSquare,
  CreditCard,
  Home,
  Moon,
  Plus,
  Sun,
  User,
  X,
} from 'lucide-react';
import { NavTab } from '../types';
import { OfflineIndicator } from './OfflineIndicator';

interface PhoneFrameShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  topTitle: string;
  showBack?: boolean;
  onBack?: () => void;
  onQuickAdd?: () => void;
  unreadCount: number;
  onOpenNotifications: () => void;
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
  toast?: { id: string; title: string; body: string } | null;
  onDismissToast?: () => void;
  hideChrome?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'pay', label: 'Pay', icon: CreditCard },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'profile', label: 'Prefs', icon: User },
];

export function PhoneFrameShell({
  activeTab,
  onSelectTab,
  topTitle,
  showBack = false,
  onBack,
  onQuickAdd,
  unreadCount,
  onOpenNotifications,
  themeMode,
  onToggleTheme,
  toast,
  onDismissToast,
  hideChrome = false,
  children,
}: PhoneFrameShellProps) {
  return (
    <div className="min-h-[100dvh] w-full sm:bg-gradient-to-br sm:from-[#34266B] sm:via-[#24194A] sm:to-[#150E2E] dark:sm:from-[#0C0916] dark:sm:via-[#090712] dark:sm:to-[#05040A] sm:flex sm:items-center sm:justify-center sm:p-4 transition-colors duration-200">
      <div className="relative w-full h-[100dvh] sm:max-w-[400px] sm:h-[820px] sm:rounded-[42px] sm:border-[8px] sm:border-[#1E1A2E] dark:sm:border-[#242038] sm:shadow-2xl bg-gradient-to-b from-[#ECE2FF] via-[#FDF0EA]/75 via-35% to-[#F6F4FA] dark:from-[#221A3D] dark:via-[#141120] dark:via-35% dark:to-[#0D0C14] text-[#1A1826] dark:text-[#F4F2FA] flex flex-col overflow-hidden transition-colors duration-200">
        {!hideChrome && (
          <header className="shrink-0 h-14 px-4 flex items-center justify-between gap-2 z-20">
            <div className="flex items-center gap-2 min-w-0">
              {showBack && onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Go back"
                  className="min-h-[40px] min-w-[40px] -ml-1 flex items-center justify-center rounded-full bg-white/90 dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#1A1826] dark:text-[#F4F2FA] active:scale-95 transition-transform"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <h1 className="font-display text-[17px] font-bold text-[#1A1826] dark:text-[#F4F2FA] truncate">
                {topTitle}
              </h1>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={themeMode === 'dark' ? 'Switch to Day mode' : 'Switch to Night mode'}
                title={themeMode === 'dark' ? 'Day mode' : 'Night mode'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-white/90 dark:bg-[#171522] border border-[#E6E1F3] dark:border-[#272338] text-[#1A1826] dark:text-[#F4F2FA] hover:border-[#7B5CFA]/50 transition-colors active:scale-95"
              >
                {themeMode === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-[#7B5CFA]" />
                )}
              </button>
              {onQuickAdd && activeTab === 'home' && (
                <button
                  type="button"
                  onClick={onQuickAdd}
                  aria-label="Create task"
                  title="Create task"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-[#7B5CFA] hover:bg-[#6845F5] text-white shadow-md shadow-[#7B5CFA]/30 transition-colors active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Open notifications"
                className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-white/90 dark:bg-[#171522] border border-[#E6E1F3] dark:border-[#272338] text-[#1A1826] dark:text-[#F4F2FA] hover:text-[#7B5CFA] dark:hover:text-[#A992FF] transition-colors active:scale-95"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#7B5CFA] text-white text-[10px] font-bold tabular-nums-mono flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
          </header>
        )}

        <OfflineIndicator />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="absolute top-16 left-3 right-3 z-30 rounded-2xl bg-[#271C54] dark:bg-[#1E1933] text-white border border-[#7B5CFA]/50 p-3 shadow-xl flex items-start gap-2.5"
          >
            <span className="w-8 h-8 rounded-full bg-[#7B5CFA]/30 text-[#D9CEFF] flex items-center justify-center shrink-0 mt-0.5">
              <Bell className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xs font-bold text-white truncate">{toast.title}</p>
              <p className="text-[11px] text-purple-100/90 mt-0.5 leading-snug">{toast.body}</p>
            </div>
            {onDismissToast && (
              <button
                type="button"
                onClick={onDismissToast}
                aria-label="Dismiss alert"
                className="min-h-[32px] min-w-[32px] rounded-xl text-purple-100/80 hover:bg-white/10 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <main className="flex-1 overflow-y-auto no-scrollbar relative">
          {children}
        </main>

        {!hideChrome && (
          <div className="shrink-0 px-3 pb-2.5 pt-1 z-20">
            <nav
              aria-label="Main navigation"
              className="h-[62px] px-1.5 rounded-[26px] bg-white/95 dark:bg-[#171522]/95 backdrop-blur-md border border-[#EAE5F5] dark:border-[#272338] shadow-[0_10px_28px_-8px_rgba(30,27,75,0.14)] grid grid-cols-5 items-center gap-1"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-[20px] transition-all ${
                      isActive
                        ? 'bg-[#7B5CFA] dark:bg-[#8B6EFF] text-white shadow-md shadow-[#7B5CFA]/25'
                        : 'text-[#6E6A7C] dark:text-[#9D97B0] hover:text-[#1A1826] dark:hover:text-[#F4F2FA]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}
      </div>
    </div>
  );
}
