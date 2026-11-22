import { useState } from 'react';
import { BellOff, BellRing, CheckCheck, Clock, Repeat, Wallet, X } from 'lucide-react';
import { AppNotification } from '../types';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  pushAlertsEnabled: boolean;
  onEnablePush: () => void;
  onSendTestNotification: () => Promise<{ ok: boolean; message: string }>;
}

export function NotificationsDrawer({
  open,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
  pushAlertsEnabled,
  onEnablePush,
  onSendTestNotification,
}: NotificationsDrawerProps) {
  const [testing, setTesting] = useState(false);
  const [testNote, setTestNote] = useState('');

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const getIcon = (kind: AppNotification['kind']) => {
    switch (kind) {
      case 'auto_raised':
        return <Repeat className="w-4 h-4 text-[#7B5CFA] dark:text-[#A992FF]" />;
      case 'pending_due':
        return <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'urgent_deadline':
      default:
        return <Clock className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestNote('');
    try {
      const res = await onSendTestNotification();
      setTestNote(res.message);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/50 backdrop-blur-[2px]">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div className="bg-white dark:bg-[#171522] rounded-t-[30px] max-h-[84%] flex flex-col shadow-2xl border-t border-[#EAE5F5] dark:border-[#272338]">
        <div className="w-10 h-1.5 bg-[#DFD9EE] dark:bg-[#2F2A44] rounded-full mx-auto mt-3 mb-1 shrink-0" />
        <div className="px-4 py-3 border-b border-[#EFEBF8] dark:border-[#272338] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-display text-base font-bold text-[#1A1826] dark:text-[#F4F2FA]">
              Notifications
            </h2>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0]">
              {unreadCount > 0 ? `${unreadCount} unread alert${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[#7B5CFA] dark:text-[#A992FF] hover:bg-[#EFEAFF] dark:hover:bg-[#271F45] flex items-center gap-1 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#6E6A7C] dark:text-[#9D97B0] hover:bg-[#F6F4FA] dark:hover:bg-[#221E33]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="mx-4 mt-3 space-y-2 shrink-0">
          {!pushAlertsEnabled && typeof window !== 'undefined' && 'Notification' in window && (
            <div className="p-3 rounded-2xl bg-[#EFEAFF] dark:bg-[#241C42] border border-[#DDD3FF] dark:border-[#392E66] flex items-center justify-between gap-2">
              <span className="text-xs text-[#3C2885] dark:text-[#DCD4FF] font-medium">
                Enable device alerts for urgent tasks & bills
              </span>
              <button
                type="button"
                onClick={onEnablePush}
                className="min-h-[36px] px-3 rounded-xl bg-[#7B5CFA] hover:bg-[#6845F5] text-white text-xs font-semibold shrink-0"
              >
                Enable
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#EAE5F5] dark:border-[#272338] px-3 py-2">
            <span className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] font-medium">
              Check normal alert delivery
            </span>
            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTest()}
              className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] text-[#7B5CFA] dark:text-[#A992FF] text-xs font-semibold flex items-center gap-1.5 shrink-0 hover:border-[#7B5CFA]/50 disabled:opacity-50"
            >
              <BellRing className="w-3.5 h-3.5" />
              {testing ? 'Sending...' : 'Test Alert'}
            </button>
          </div>

          {testNote && (
            <p className="text-[11px] font-medium text-[#7B5CFA] dark:text-[#C4B5FD] px-1">
              {testNote}
            </p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-10 text-center">
              <div className="w-11 h-11 rounded-full bg-[#F6F4FA] dark:bg-[#110F1A] text-[#6E6A7C] dark:text-[#9D97B0] flex items-center justify-center mx-auto mb-3">
                <BellOff className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">No alerts yet</p>
              <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-1">
                Urgent deadlines, auto-raised monthly tasks, and Pay Later dues appear here.
              </p>
            </div>
          ) : (
            notifications.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => {
                  if (!notif.isRead) onMarkRead(notif.id);
                }}
                className={`w-full text-left p-3.5 rounded-2xl border transition-colors flex items-start gap-3 ${
                  notif.isRead
                    ? 'bg-[#F6F4FA] dark:bg-[#110F1A] border-[#EAE5F5] dark:border-[#272338] opacity-75'
                    : 'bg-white dark:bg-[#1D1A2B] border-[#D8CEFF] dark:border-[#7B5CFA]/40 card-shadow'
                }`}
              >
                <div className="w-9 h-9 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(notif.kind)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA] truncate">
                      {notif.title}
                    </p>
                    {!notif.isRead && (
                      <span className="text-[11px] font-semibold text-[#7B5CFA] dark:text-[#A992FF] shrink-0">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0] mt-0.5 leading-relaxed">
                    {notif.body}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
