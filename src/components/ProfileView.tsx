import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Cloud,
  LogOut,
  Moon,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';
import { BLUEPRINT_LIMITS, UserProfile } from '../types';

interface ProfileViewProps {
  profile: UserProfile | null;
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
  onSaveSettings: (input: {
    defaultUpiId: string;
    pushAlertsEnabled: boolean;
    themeMode?: 'light' | 'dark';
  }) => Promise<void>;
  onManualSync: () => Promise<{ raisedCount: number; alertsCount: number }>;
  onSendTestNotification: () => Promise<{ ok: boolean; message: string }>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  profile,
  themeMode,
  onToggleTheme,
  onSaveSettings,
  onManualSync,
  onSendTestNotification,
  onSignOut,
}: ProfileViewProps) {
  const [defaultUpiId, setDefaultUpiId] = useState(profile?.defaultUpiId || '');
  const [pushEnabled, setPushEnabled] = useState(Boolean(profile?.pushAlertsEnabled));
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setDefaultUpiId(profile?.defaultUpiId || '');
    setPushEnabled(Boolean(profile?.pushAlertsEnabled));
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      await onSaveSettings({
        defaultUpiId: defaultUpiId.trim(),
        pushAlertsEnabled: pushEnabled,
        themeMode,
      });
      setStatusMsg('Settings saved to cloud.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePush = async () => {
    const next = !pushEnabled;
    if (next && typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'denied') {
          setStatusMsg('Notifications are blocked in browser site settings.');
        }
      } catch {
        // ignore in restricted contexts
      }
    }
    setPushEnabled(next);
    await onSaveSettings({
      defaultUpiId: defaultUpiId.trim(),
      pushAlertsEnabled: next,
      themeMode,
    });
    setStatusMsg(next ? 'Normal notifications & deadline alerts enabled.' : 'Push alerts paused.');
  };

  const handleTestNotification = async () => {
    setTestingNotif(true);
    setStatusMsg('');
    try {
      const res = await onSendTestNotification();
      setStatusMsg(res.message);
    } finally {
      setTestingNotif(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setStatusMsg('');
    try {
      const res = await onManualSync();
      setStatusMsg(
        res.raisedCount > 0
          ? `Synced: ${res.raisedCount} monthly task${res.raisedCount > 1 ? 's' : ''} raised.`
          : 'Monthly auto-raise check complete. All active rules are up to date.'
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="p-4 pb-6 space-y-4">
      {/* Anonymous Account & Cloud Card (No user names displayed) */}
      <div className="rounded-[28px] bg-gradient-to-br from-[#7B5CFA] to-[#5B3EE6] p-4 text-white shadow-lg flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              Cloud Sync Active
            </p>
            <p className="text-[11px] text-purple-100/90 mt-0.5 truncate">
              {profile?.lastAutoRaiseSync
                ? `Last checked ${profile.lastAutoRaiseSync}`
                : 'Private database & offline cache active'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={() => void handleSync()}
          className="min-h-[40px] px-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing' : 'Sync'}
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-2xl bg-[#E3F6E8] dark:bg-[#143021] border border-[#C6EBD0] dark:border-[#1E4A32] px-3.5 py-2.5 text-xs font-medium text-[#1D6B3A] dark:text-[#6EE7B7]">
          {statusMsg}
        </div>
      )}

      {/* Day / Night Mode & Notifications Grouped Card */}
      <div className="rounded-[26px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] card-shadow divide-y divide-[#F0ECF8] dark:divide-[#272338]">
        {/* Day / Night Switch */}
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center shrink-0">
              {themeMode === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">
                {themeMode === 'dark' ? 'Night Mode' : 'Day Mode'}
              </p>
              <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0]">
                Light or dark theme appearance
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={themeMode === 'dark'}
            aria-label="Toggle Night Mode"
            onClick={onToggleTheme}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              themeMode === 'dark' ? 'bg-[#7B5CFA]' : 'bg-[#D5CFE6]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                themeMode === 'dark' ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Notifications Switch + Test Button */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1A1826] dark:text-[#F4F2FA]">
                  Normal Notifications
                </p>
                <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0]">
                  Device alerts for urgent tasks &amp; bills
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={pushEnabled}
              aria-label="Toggle Deadline Push Alerts"
              onClick={() => void handleTogglePush()}
              className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                pushEnabled ? 'bg-[#7B5CFA]' : 'bg-[#D5CFE6] dark:bg-[#2F2A44]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  pushEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            disabled={testingNotif}
            onClick={() => void handleTestNotification()}
            className="w-full min-h-[42px] rounded-2xl bg-[#EFEAFF] hover:bg-[#E4DCFF] dark:bg-[#271F45] dark:hover:bg-[#322859] text-[#5B3EE6] dark:text-[#C4B5FD] text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <BellRing className="w-4 h-4" />
            {testingNotif ? 'Sending Notification...' : 'Send Test Notification'}
          </button>
        </div>
      </div>

      {/* Optional Saved Payee UPI ID */}
      <form
        onSubmit={handleSave}
        className="rounded-[26px] bg-white dark:bg-[#171522] border border-[#EAE5F5] dark:border-[#272338] p-4 card-shadow space-y-3"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-[#EFEAFF] dark:bg-[#271F45] text-[#7B5CFA] dark:text-[#A992FF] flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-bold text-[#1A1826] dark:text-[#F4F2FA]">
              Default Payee UPI ID (Optional)
            </h3>
            <p className="text-xs text-[#6E6A7C] dark:text-[#9D97B0]">
              Leave blank to open UPI scanner directly without typing a UPI ID.
            </p>
          </div>
        </div>
        <input
          type="text"
          maxLength={BLUEPRINT_LIMITS.UPI_ID_MAX}
          placeholder="Optional (leave blank for QR scan)"
          value={defaultUpiId}
          onChange={(e) => setDefaultUpiId(e.target.value)}
          className="w-full min-h-[44px] rounded-2xl bg-[#F6F4FA] dark:bg-[#110F1A] border border-[#E6E1F3] dark:border-[#272338] px-3.5 text-sm text-[#1A1826] dark:text-[#F4F2FA] placeholder:text-[#8E899E] focus:outline-none focus:ring-2 focus:ring-[#7B5CFA]/30"
        />
        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[44px] rounded-2xl bg-[#7B5CFA] hover:bg-[#6845F5] dark:bg-[#8B6EFF] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Log Out */}
      <button
        type="button"
        onClick={() => void onSignOut()}
        className="w-full min-h-[48px] rounded-2xl bg-white dark:bg-[#171522] border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-semibold text-sm flex items-center justify-center gap-2 card-shadow"
      >
        <LogOut className="w-4 h-4" />
        Log Out
      </button>
    </div>
  );
}
