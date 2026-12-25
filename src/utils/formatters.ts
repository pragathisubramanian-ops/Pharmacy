import { BLUEPRINT_LIMITS, TransactionRecord, UpiApp } from '../types';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getFirstName(displayName?: string | null, email?: string | null): string {
  if (displayName && displayName.trim().length > 0) {
    return displayName.trim().split(/\s+/)[0];
  }
  if (email) {
    return email.split('@')[0];
  }
  return 'there';
}

export function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'ALL') return 'All Months';
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return monthKey;
  }
  const d = new Date(year, monthIdx, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function getMonthDropdownOptions(transactions: TransactionRecord[]): { value: string; label: string }[] {
  const currentYear = new Date().getFullYear();
  const monthSet = new Set<string>();

  for (let m = 1; m <= 12; m += 1) {
    monthSet.add(`${currentYear}-${String(m).padStart(2, '0')}`);
  }

  for (const tx of transactions) {
    if (BLUEPRINT_LIMITS.MONTH_PATTERN.test(tx.monthKey)) {
      monthSet.add(tx.monthKey);
    }
  }

  const sortedMonths = Array.from(monthSet).sort((a, b) => a.localeCompare(b));
  return [
    ...sortedMonths.map((m) => ({ value: m, label: formatMonthLabel(m) })),
    { value: 'ALL', label: 'All Months' },
  ];
}

export function formatDateReadable(isoDate: string): string {
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function getDeadlineDeltaText(isoDate: string): { label: string; isUrgentSoon: boolean } {
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(isoDate)) {
    return { label: isoDate, isUrgentSoon: false };
  }
  const todayStr = getTodayISO();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [dy, dm, dd] = isoDate.split('-').map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const dueUtc = Date.UTC(dy, dm - 1, dd);
  const diffDays = Math.round((dueUtc - todayUtc) / 86400000);

  if (diffDays < 0) {
    return { label: `Overdue ${Math.abs(diffDays)}d`, isUrgentSoon: true };
  }
  if (diffDays === 0) {
    return { label: 'Due today', isUrgentSoon: true };
  }
  if (diffDays === 1) {
    return { label: 'Due tomorrow', isUrgentSoon: true };
  }
  if (diffDays <= 3) {
    return { label: `In ${diffDays} days`, isUrgentSoon: true };
  }
  return { label: formatDateReadable(isoDate), isUrgentSoon: false };
}

export function buildUpiDeepLink(app: UpiApp, upiId: string, amount: number, note: string): string {
  const cleanUpi = (upiId || '').trim();
  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

  const androidPackageMap: Record<UpiApp, string> = {
    GPay: 'com.google.android.apps.nbu.paisa.user',
    PhonePe: 'com.phonepe.app',
    Paytm: 'net.one97.paytm',
    BHIM: 'in.org.npci.upiapp',
  };

  const pkg = androidPackageMap[app];

  // If user didn't enter a recipient UPI ID, launch the chosen UPI app directly (to Scan & Pay)
  if (!cleanUpi) {
    if (isAndroid) {
      return `intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${pkg};end;`;
    }
    switch (app) {
      case 'GPay':
        return 'tez://';
      case 'PhonePe':
        return 'phonepe://';
      case 'Paytm':
        return 'paytmmp://';
      case 'BHIM':
      default:
        return 'upi://';
    }
  }

  const safePa = encodeURIComponent(cleanUpi);
  const safePn = encodeURIComponent('Payee');
  const safeTn = encodeURIComponent(note.trim().slice(0, 50) || 'Payment');
  const safeAm = encodeURIComponent(amount.toFixed(2));
  const query = `pa=${safePa}&pn=${safePn}&tn=${safeTn}&am=${safeAm}&cu=INR`;

  if (isAndroid) {
    return `intent://pay?${query}#Intent;scheme=upi;package=${pkg};end;`;
  }

  switch (app) {
    case 'GPay':
      return `tez://upi/pay?${query}`;
    case 'PhonePe':
      return `phonepe://pay?${query}`;
    case 'Paytm':
      return `paytmmp://pay?${query}`;
    case 'BHIM':
    default:
      return `upi://pay?${query}`;
  }
}

export function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 16) || 'doc';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}_${Date.now()}_${rand}`;
}
