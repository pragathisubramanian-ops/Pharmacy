export type NavTab = 'home' | 'tasks' | 'pay' | 'stats' | 'profile';

export type TaskPriority = 'Urgent' | 'High' | 'Medium' | 'Low';
export type TaskMode = 'one_time' | 'monthly_instance';
export type TaskStatus = 'open' | 'closed';

export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'Income' | 'Cash' | 'Card' | 'UPI' | 'Net Banking' | 'Pay Later';
export type TransactionStatus = 'paid' | 'pending';
export type UpiApp = 'GPay' | 'PhonePe' | 'Paytm' | 'BHIM';

export type NotificationKind = 'urgent_deadline' | 'auto_raised' | 'pending_due' | 'payment_settled';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  MONTH_PATTERN: /^\d{4}-\d{2}$/,
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 200,
  PHOTO_URL_MAX: 500,
  UPI_ID_MAX: 120,
  TX_TITLE_MAX: 120,
  CATEGORY_MAX: 60,
  TX_DESC_MAX: 300,
  TASK_TITLE_MAX: 140,
  TASK_NOTES_MAX: 400,
  NOTIF_TITLE_MAX: 140,
  NOTIF_BODY_MAX: 320,
  AMOUNT_MAX: 100000000,
} as const;

export const PRIORITY_ORDER: Record<TaskPriority, number> = {
  Urgent: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  defaultUpiId: string;
  pushAlertsEnabled: boolean;
  themeMode?: 'light' | 'dark';
  lastAutoRaiseSync: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  type: TransactionType;
  title: string;
  category: string;
  amount: number;
  date: string;
  monthKey: string;
  description: string;
  paymentMethod: PaymentMethod;
  status: TransactionStatus;
  dueDate: string;
  upiId: string;
  upiApp: UpiApp | '';
  linkedTaskId: string;
  paidAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskItem {
  id: string;
  userId: string;
  title: string;
  mode: TaskMode;
  priority: TaskPriority;
  category: string;
  deadline: string;
  billAmount: number;
  payeeUpiId: string;
  notes: string;
  status: TaskStatus;
  recurringRuleId: string;
  instanceMonth: string;
  linkedTxId: string;
  closedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecurringTaskRule {
  id: string;
  userId: string;
  title: string;
  priority: TaskPriority;
  category: string;
  triggerDay: number;
  startMonth: string;
  endMonth: string;
  billAmount: number;
  payeeUpiId: string;
  notes: string;
  isPaused: boolean;
  lastRaisedMonth: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  kind: NotificationKind;
  refId: string;
  isRead: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrefillExpenseDraft {
  title: string;
  category: string;
  amount: string;
  description: string;
  upiId: string;
  linkedTaskId: string;
}

export interface ActiveUpiCheckout {
  existingTxId?: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  description: string;
  upiApp: UpiApp;
  upiId: string;
  deepLink: string;
  linkedTaskId: string;
  launchedAt: number;
}
