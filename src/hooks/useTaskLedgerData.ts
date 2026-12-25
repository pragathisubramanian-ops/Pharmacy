import { useCallback, useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  AppNotification,
  BLUEPRINT_LIMITS,
  PaymentMethod,
  RecurringTaskRule,
  TaskItem,
  TaskPriority,
  TransactionRecord,
  UpiApp,
  UserProfile,
} from '../types';
import {
  clampString,
  generateSafeId,
  getCurrentMonthKey,
  getDeadlineDeltaText,
  getTodayISO,
} from '../utils/formatters';

export function useTaskLedgerData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringTaskRule[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [authError, setAuthError] = useState<string>('');
  const [activeToast, setActiveToast] = useState<{ id: string; title: string; body: string } | null>(null);

  const autoSyncRanRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const loadedFlagsRef = useRef({
    profile: false,
    tx: false,
    tasks: false,
    rules: false,
    notifs: false,
  });

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setActiveToast(null);
  }, []);

  const showToast = useCallback((title: string, body: string) => {
    if (typeof window === 'undefined') return;
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setActiveToast({ id, title, body });
    toastTimerRef.current = window.setTimeout(() => {
      setActiveToast(null);
      toastTimerRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  if (fatalError) {
    throw fatalError;
  }

  const captureFirestoreError = useCallback(
    (err: unknown, op: OperationType, path: string | null) => {
      try {
        handleFirestoreError(err, op, path);
      } catch (wrapped) {
        setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
    []
  );

  // 1. Auth Listener & Profile Bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfile(null);
        setTransactions([]);
        setTasks([]);
        setRecurringRules([]);
        setNotifications([]);
        setDataLoading(false);
        autoSyncRanRef.current = null;
        return;
      }

      setDataLoading(true);
      loadedFlagsRef.current = {
        profile: false,
        tx: false,
        tasks: false,
        rules: false,
        notifs: false,
      };

      const userPath = `users/${firebaseUser.uid}`;
      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        const snap = await getDoc(userRef);
        const safeName = clampString(
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
          BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
        );
        const safeEmail = clampString(firebaseUser.email || '', BLUEPRINT_LIMITS.EMAIL_MAX);
        const safePhoto = clampString(firebaseUser.photoURL || '', BLUEPRINT_LIMITS.PHOTO_URL_MAX);

        if (!snap.exists()) {
          const initialTheme =
            typeof window !== 'undefined' && window.localStorage.getItem('taskledger_theme') === 'dark'
              ? 'dark'
              : 'light';
          await setDoc(userRef, {
            uid: firebaseUser.uid,
            displayName: safeName,
            email: safeEmail,
            photoURL: safePhoto,
            defaultUpiId: '',
            pushAlertsEnabled: false,
            themeMode: initialTheme,
            lastAutoRaiseSync: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const existingData = snap.data() as UserProfile;
          if (
            existingData.displayName !== safeName ||
            existingData.email !== safeEmail ||
            existingData.photoURL !== safePhoto
          ) {
            await updateDoc(userRef, {
              displayName: safeName,
              email: safeEmail,
              photoURL: safePhoto,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        captureFirestoreError(err, OperationType.WRITE, userPath);
      }
    });

    return () => unsub();
  }, [captureFirestoreError]);

  // 2. Real-time Firestore Subscriptions (Strictly gated on authReady && user)
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const markLoaded = (key: keyof typeof loadedFlagsRef.current) => {
      loadedFlagsRef.current[key] = true;
      const all = loadedFlagsRef.current;
      if (all.profile && all.tx && all.tasks && all.rules && all.notifs) {
        setDataLoading(false);
      }
    };

    const userDocRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
        markLoaded('profile');
      },
      (err) => captureFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const txPath = `users/${uid}/transactions`;
    const txQuery = query(collection(db, 'users', uid, 'transactions'), where('userId', '==', uid));
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const list: TransactionRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionRecord, 'id'>),
        }));
        list.sort((a, b) => {
          const dateCmp = b.date.localeCompare(a.date);
          if (dateCmp !== 0) return dateCmp;
          return b.id.localeCompare(a.id);
        });
        setTransactions(list);
        markLoaded('tx');
      },
      (err) => captureFirestoreError(err, OperationType.LIST, txPath)
    );

    const tasksPath = `users/${uid}/tasks`;
    const tasksQuery = query(collection(db, 'users', uid, 'tasks'), where('userId', '==', uid));
    const unsubTasks = onSnapshot(
      tasksQuery,
      (snap) => {
        const list: TaskItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TaskItem, 'id'>),
        }));
        setTasks(list);
        markLoaded('tasks');
      },
      (err) => captureFirestoreError(err, OperationType.LIST, tasksPath)
    );

    const rulesPath = `users/${uid}/recurringTasks`;
    const rulesQuery = query(collection(db, 'users', uid, 'recurringTasks'), where('userId', '==', uid));
    const unsubRules = onSnapshot(
      rulesQuery,
      (snap) => {
        const list: RecurringTaskRule[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RecurringTaskRule, 'id'>),
        }));
        setRecurringRules(list);
        markLoaded('rules');
      },
      (err) => captureFirestoreError(err, OperationType.LIST, rulesPath)
    );

    const notifsPath = `users/${uid}/notifications`;
    const notifsQuery = query(collection(db, 'users', uid, 'notifications'), where('userId', '==', uid));
    const unsubNotifs = onSnapshot(
      notifsQuery,
      (snap) => {
        const list: AppNotification[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppNotification, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
          return b.id.localeCompare(a.id);
        });
        setNotifications(list);
        markLoaded('notifs');
      },
      (err) => captureFirestoreError(err, OperationType.LIST, notifsPath)
    );

    return () => {
      unsubProfile();
      unsubTx();
      unsubTasks();
      unsubRules();
      unsubNotifs();
    };
  }, [authReady, user, captureFirestoreError]);

  const sendBrowserPush = useCallback(
    async (
      title: string,
      body: string,
      options?: { force?: boolean; tag?: string; skipToast?: boolean }
    ): Promise<boolean> => {
      if (!options?.skipToast) {
        showToast(title, body);
      }

      const shouldNotify = Boolean(options?.force || profile?.pushAlertsEnabled);
      if (
        !shouldNotify ||
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        Notification.permission !== 'granted'
      ) {
        return false;
      }

      const notifOptions: NotificationOptions = {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: options?.tag || 'taskledger-alert',
      };

      // Android Chrome PWA requires ServiceWorkerRegistration.showNotification()
      if ('serviceWorker' in navigator) {
        try {
          const swReg = await Promise.race<ServiceWorkerRegistration | null>([
            navigator.serviceWorker.ready,
            new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
          ]);
          if (swReg && typeof swReg.showNotification === 'function') {
            await swReg.showNotification(title, notifOptions);
            return true;
          }
        } catch {
          // fall back to window.Notification
        }
      }

      try {
        new Notification(title, notifOptions);
        return true;
      } catch {
        return false;
      }
    },
    [profile?.pushAlertsEnabled, showToast]
  );

  // 3. Auto-Raise Monthly Recurring Tasks & Alert Sync
  const runAutoRaiseSync = useCallback(
    async (forceManual = false): Promise<{ raisedCount: number; alertsCount: number }> => {
      if (!user) return { raisedCount: 0, alertsCount: 0 };
      const uid = user.uid;
      const currentMonth = getCurrentMonthKey();
      const todayDay = new Date().getDate();
      let raisedCount = 0;
      let alertsCount = 0;

      const existingTaskIds = new Set(tasks.map((t) => t.id));
      const existingNotifIds = new Set(notifications.map((n) => n.id));

      for (const rule of recurringRules) {
        if (rule.isPaused) continue;
        if (currentMonth < rule.startMonth || currentMonth > rule.endMonth) continue;
        if (rule.lastRaisedMonth === currentMonth) continue;
        if (!forceManual && todayDay < rule.triggerDay) continue;

        const safeMonthSuffix = currentMonth.replace('-', '');
        const taskId = `m_${rule.id}_${safeMonthSuffix}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);

        if (!existingTaskIds.has(taskId)) {
          const dayStr = String(Math.min(28, Math.max(1, rule.triggerDay))).padStart(2, '0');
          const deadline = `${currentMonth}-${dayStr}`;
          const taskPath = `users/${uid}/tasks/${taskId}`;
          const notifId = `n_auto_${taskId}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
          const notifPath = `users/${uid}/notifications/${notifId}`;

          try {
            await setDoc(doc(db, 'users', uid, 'tasks', taskId), {
              userId: uid,
              title: clampString(rule.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX),
              mode: 'monthly_instance',
              priority: rule.priority,
              category: clampString(rule.category || 'Bills', BLUEPRINT_LIMITS.CATEGORY_MAX),
              deadline,
              billAmount: Math.max(0, Math.min(BLUEPRINT_LIMITS.AMOUNT_MAX, Number(rule.billAmount) || 0)),
              payeeUpiId: clampString(rule.payeeUpiId || '', BLUEPRINT_LIMITS.UPI_ID_MAX),
              notes: clampString(rule.notes || 'Auto-raised monthly task', BLUEPRINT_LIMITS.TASK_NOTES_MAX),
              status: 'open',
              recurringRuleId: rule.id,
              instanceMonth: currentMonth,
              linkedTxId: '',
              closedAt: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            await updateDoc(doc(db, 'users', uid, 'recurringTasks', rule.id), {
              lastRaisedMonth: currentMonth,
              updatedAt: serverTimestamp(),
            });

            if (!existingNotifIds.has(notifId)) {
              const title = clampString(`Monthly Task Raised: ${rule.title}`, BLUEPRINT_LIMITS.NOTIF_TITLE_MAX);
              const body = clampString(
                `Scheduled for ${deadline}${rule.billAmount > 0 ? ` · Bill ₹${rule.billAmount}` : ''}`,
                BLUEPRINT_LIMITS.NOTIF_BODY_MAX
              );
              await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
                userId: uid,
                title,
                body,
                kind: 'auto_raised',
                refId: taskId,
                isRead: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              void sendBrowserPush(title, body, { tag: notifId });
              alertsCount += 1;
            }

            raisedCount += 1;
          } catch (err) {
            captureFirestoreError(err, OperationType.WRITE, `${taskPath} / ${notifPath}`);
          }
        }
      }

      // Check urgent open task deadlines & pending dues
      for (const task of tasks) {
        if (task.status !== 'open') continue;
        const delta = getDeadlineDeltaText(task.deadline);
        if (task.priority === 'Urgent' || delta.isUrgentSoon) {
          const notifId = `n_urg_${task.id}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
          if (!existingNotifIds.has(notifId)) {
            try {
              const title = clampString(`Urgent Deadline: ${task.title}`, BLUEPRINT_LIMITS.NOTIF_TITLE_MAX);
              const body = clampString(
                `${delta.label} · ${task.priority} priority${task.billAmount > 0 ? ` · ₹${task.billAmount}` : ''}`,
                BLUEPRINT_LIMITS.NOTIF_BODY_MAX
              );
              await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
                userId: uid,
                title,
                body,
                kind: 'urgent_deadline',
                refId: task.id,
                isRead: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              void sendBrowserPush(title, body, { tag: notifId });
              alertsCount += 1;
            } catch (err) {
              captureFirestoreError(err, OperationType.CREATE, `users/${uid}/notifications/${notifId}`);
            }
          }
        }
      }

      for (const tx of transactions) {
        if (tx.status !== 'pending' || !tx.dueDate) continue;
        const delta = getDeadlineDeltaText(tx.dueDate);
        if (delta.isUrgentSoon) {
          const notifId = `n_due_${tx.id}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
          if (!existingNotifIds.has(notifId)) {
            try {
              const title = clampString(`Pending Due: ${tx.title}`, BLUEPRINT_LIMITS.NOTIF_TITLE_MAX);
              const body = clampString(
                `${delta.label} · Pay Later balance ₹${tx.amount}`,
                BLUEPRINT_LIMITS.NOTIF_BODY_MAX
              );
              await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
                userId: uid,
                title,
                body,
                kind: 'pending_due',
                refId: tx.id,
                isRead: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              void sendBrowserPush(title, body, { tag: notifId });
              alertsCount += 1;
            } catch (err) {
              captureFirestoreError(err, OperationType.CREATE, `users/${uid}/notifications/${notifId}`);
            }
          }
        }
      }

      if (forceManual || raisedCount > 0) {
        try {
          await updateDoc(doc(db, 'users', uid), {
            lastAutoRaiseSync: getTodayISO(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          captureFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        }
      }

      return { raisedCount, alertsCount };
    },
    [user, tasks, notifications, recurringRules, transactions, sendBrowserPush, captureFirestoreError]
  );

  useEffect(() => {
    if (!authReady || !user || dataLoading) return;
    const syncKey = `${user.uid}_${getTodayISO()}_${recurringRules.length}_${tasks.length}`;
    if (autoSyncRanRef.current === syncKey) return;
    autoSyncRanRef.current = syncKey;
    void runAutoRaiseSync(false);
  }, [authReady, user, dataLoading, recurringRules.length, tasks.length, runAutoRaiseSync]);

  // Auth Actions
  const signInWithGoogle = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // Transaction Actions
  const addIncome = async (input: {
    title: string;
    category: string;
    amount: number;
    date: string;
    description?: string;
  }): Promise<string> => {
    if (!user) throw new Error('Not signed in');
    const uid = user.uid;
    const txId = generateSafeId('inc');
    const safeTitle = clampString(input.title, BLUEPRINT_LIMITS.TX_TITLE_MAX);
    const safeCat = clampString(input.category || safeTitle || 'Income', BLUEPRINT_LIMITS.CATEGORY_MAX);
    const safeDate = BLUEPRINT_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayISO();
    const monthKey = safeDate.slice(0, 7);
    const amount = Math.min(BLUEPRINT_LIMITS.AMOUNT_MAX, Math.max(0.01, Number(input.amount)));
    const path = `users/${uid}/transactions/${txId}`;

    try {
      await setDoc(doc(db, 'users', uid, 'transactions', txId), {
        userId: uid,
        type: 'income',
        title: safeTitle,
        category: safeCat,
        amount,
        date: safeDate,
        monthKey,
        description: clampString(input.description || '', BLUEPRINT_LIMITS.TX_DESC_MAX),
        paymentMethod: 'Income',
        status: 'paid',
        dueDate: '',
        upiId: '',
        upiApp: '',
        linkedTaskId: '',
        paidAt: new Date().toISOString(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return txId;
    } catch (err) {
      captureFirestoreError(err, OperationType.CREATE, path);
      throw err;
    }
  };

  const closeTaskInternal = async (uid: string, taskId: string, linkedTxId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status === 'closed') return;
    const taskPath = `users/${uid}/tasks/${taskId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
        status: 'closed',
        closedAt: new Date().toISOString(),
        linkedTxId: clampString(linkedTxId, BLUEPRINT_LIMITS.ID_MAX),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      captureFirestoreError(err, OperationType.UPDATE, taskPath);
    }
  };

  const addExpense = async (input: {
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
  }): Promise<string> => {
    if (!user) throw new Error('Not signed in');
    const uid = user.uid;
    const txId = generateSafeId('exp');
    const safeTitle = clampString(input.title, BLUEPRINT_LIMITS.TX_TITLE_MAX);
    const safeCat = clampString(input.category || safeTitle || 'General', BLUEPRINT_LIMITS.CATEGORY_MAX);
    const safeDate = BLUEPRINT_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayISO();
    const monthKey = safeDate.slice(0, 7);
    const amount = Math.min(BLUEPRINT_LIMITS.AMOUNT_MAX, Math.max(0.01, Number(input.amount)));
    const isPending = input.paymentMethod === 'Pay Later';
    const status = isPending ? 'pending' : 'paid';
    const safeDueDate =
      input.paymentMethod === 'Pay Later' && input.dueDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(input.dueDate)
        ? input.dueDate
        : '';
    const linkedTaskId = clampString(input.linkedTaskId || '', BLUEPRINT_LIMITS.ID_MAX);
    const path = `users/${uid}/transactions/${txId}`;

    try {
      await setDoc(doc(db, 'users', uid, 'transactions', txId), {
        userId: uid,
        type: 'expense',
        title: safeTitle,
        category: safeCat,
        amount,
        date: safeDate,
        monthKey,
        description: clampString(input.description || '', BLUEPRINT_LIMITS.TX_DESC_MAX),
        paymentMethod: input.paymentMethod,
        status,
        dueDate: safeDueDate,
        upiId: clampString(input.upiId || '', BLUEPRINT_LIMITS.UPI_ID_MAX),
        upiApp: input.upiApp || '',
        linkedTaskId,
        paidAt: status === 'paid' ? new Date().toISOString() : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (status === 'paid' && linkedTaskId) {
        await closeTaskInternal(uid, linkedTaskId, txId);
      }

      if (input.paymentMethod === 'Pay Later' && safeDueDate) {
        const delta = getDeadlineDeltaText(safeDueDate);
        if (delta.isUrgentSoon) {
          const notifId = `n_due_${txId}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
          const nTitle = clampString(`Pending Due: ${safeTitle}`, BLUEPRINT_LIMITS.NOTIF_TITLE_MAX);
          const nBody = clampString(
            `${delta.label} · Pay Later balance ₹${amount}`,
            BLUEPRINT_LIMITS.NOTIF_BODY_MAX
          );
          await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
            userId: uid,
            title: nTitle,
            body: nBody,
            kind: 'pending_due',
            refId: txId,
            isRead: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          void sendBrowserPush(nTitle, nBody, { tag: notifId });
        }
      }

      return txId;
    } catch (err) {
      captureFirestoreError(err, OperationType.CREATE, path);
      throw err;
    }
  };

  const settlePendingTransaction = async (input: {
    txId: string;
    paymentMethod: 'Cash' | 'Card' | 'UPI' | 'Net Banking';
    upiApp?: UpiApp | '';
    upiId?: string;
    linkedTaskId?: string;
  }) => {
    if (!user) return;
    const uid = user.uid;
    const tx = transactions.find((t) => t.id === input.txId);
    if (tx && tx.status === 'paid') return;

    const path = `users/${uid}/transactions/${input.txId}`;
    const resolvedLinkedTaskId = clampString(
      input.linkedTaskId ?? tx?.linkedTaskId ?? '',
      BLUEPRINT_LIMITS.ID_MAX
    );

    try {
      await updateDoc(doc(db, 'users', uid, 'transactions', input.txId), {
        status: 'paid',
        paymentMethod: input.paymentMethod,
        upiId: clampString(input.upiId ?? tx?.upiId ?? '', BLUEPRINT_LIMITS.UPI_ID_MAX),
        upiApp: input.upiApp ?? tx?.upiApp ?? '',
        paidAt: new Date().toISOString(),
        dueDate: '',
        linkedTaskId: resolvedLinkedTaskId,
        updatedAt: serverTimestamp(),
      });

      if (resolvedLinkedTaskId) {
        await closeTaskInternal(uid, resolvedLinkedTaskId, input.txId);
      }
    } catch (err) {
      captureFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteTransaction = async (txId: string) => {
    if (!user) return;
    const uid = user.uid;
    const path = `users/${uid}/transactions/${txId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
    } catch (err) {
      captureFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Task Actions
  const createOneTimeTask = async (input: {
    title: string;
    priority: TaskPriority;
    category: string;
    deadline: string;
    billAmount: number;
    payeeUpiId?: string;
    notes?: string;
  }): Promise<string> => {
    if (!user) throw new Error('Not signed in');
    const uid = user.uid;
    const taskId = generateSafeId('tsk');
    const path = `users/${uid}/tasks/${taskId}`;
    const safeDeadline = BLUEPRINT_LIMITS.DATE_PATTERN.test(input.deadline)
      ? input.deadline
      : getTodayISO();

    try {
      const billAmt = Math.max(0, Math.min(BLUEPRINT_LIMITS.AMOUNT_MAX, Number(input.billAmount) || 0));
      const safeTitle = clampString(input.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX);
      await setDoc(doc(db, 'users', uid, 'tasks', taskId), {
        userId: uid,
        title: safeTitle,
        mode: 'one_time',
        priority: input.priority,
        category: clampString(input.category || 'General', BLUEPRINT_LIMITS.CATEGORY_MAX),
        deadline: safeDeadline,
        billAmount: billAmt,
        payeeUpiId: clampString(input.payeeUpiId || '', BLUEPRINT_LIMITS.UPI_ID_MAX),
        notes: clampString(input.notes || '', BLUEPRINT_LIMITS.TASK_NOTES_MAX),
        status: 'open',
        recurringRuleId: '',
        instanceMonth: '',
        linkedTxId: '',
        closedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const delta = getDeadlineDeltaText(safeDeadline);
      if (input.priority === 'Urgent' || delta.isUrgentSoon) {
        const notifId = `n_urg_${taskId}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
        const nTitle = clampString(`Urgent Deadline: ${safeTitle}`, BLUEPRINT_LIMITS.NOTIF_TITLE_MAX);
        const nBody = clampString(
          `${delta.label} · ${input.priority} priority${billAmt > 0 ? ` · ₹${billAmt}` : ''}`,
          BLUEPRINT_LIMITS.NOTIF_BODY_MAX
        );
        await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
          userId: uid,
          title: nTitle,
          body: nBody,
          kind: 'urgent_deadline',
          refId: taskId,
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void sendBrowserPush(nTitle, nBody, { tag: notifId });
      }

      return taskId;
    } catch (err) {
      captureFirestoreError(err, OperationType.CREATE, path);
      throw err;
    }
  };

  const createRecurringRule = async (input: {
    title: string;
    priority: TaskPriority;
    category: string;
    triggerDay: number;
    startMonth: string;
    endMonth: string;
    billAmount: number;
    payeeUpiId?: string;
    notes?: string;
  }): Promise<string> => {
    if (!user) throw new Error('Not signed in');
    const uid = user.uid;
    const ruleId = generateSafeId('rul');
    const path = `users/${uid}/recurringTasks/${ruleId}`;
    const currentMonth = getCurrentMonthKey();
    const safeStart = BLUEPRINT_LIMITS.MONTH_PATTERN.test(input.startMonth)
      ? input.startMonth
      : currentMonth;
    const safeEnd =
      BLUEPRINT_LIMITS.MONTH_PATTERN.test(input.endMonth) && input.endMonth >= safeStart
        ? input.endMonth
        : safeStart;
    const safeDay = Math.min(28, Math.max(1, Math.round(Number(input.triggerDay) || 1)));

    try {
      await setDoc(doc(db, 'users', uid, 'recurringTasks', ruleId), {
        userId: uid,
        title: clampString(input.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX),
        priority: input.priority,
        category: clampString(input.category || 'Bills', BLUEPRINT_LIMITS.CATEGORY_MAX),
        triggerDay: safeDay,
        startMonth: safeStart,
        endMonth: safeEnd,
        billAmount: Math.max(0, Math.min(BLUEPRINT_LIMITS.AMOUNT_MAX, Number(input.billAmount) || 0)),
        payeeUpiId: clampString(input.payeeUpiId || '', BLUEPRINT_LIMITS.UPI_ID_MAX),
        notes: clampString(input.notes || '', BLUEPRINT_LIMITS.TASK_NOTES_MAX),
        isPaused: false,
        lastRaisedMonth: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Immediately raise if current month is active and triggerDay <= today (or today is inside active window)
      const todayDay = new Date().getDate();
      if (currentMonth >= safeStart && currentMonth <= safeEnd && todayDay >= safeDay) {
        const safeMonthSuffix = currentMonth.replace('-', '');
        const taskId = `m_${ruleId}_${safeMonthSuffix}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
        const dayStr = String(safeDay).padStart(2, '0');
        const deadline = `${currentMonth}-${dayStr}`;

        await setDoc(doc(db, 'users', uid, 'tasks', taskId), {
          userId: uid,
          title: clampString(input.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX),
          mode: 'monthly_instance',
          priority: input.priority,
          category: clampString(input.category || 'Bills', BLUEPRINT_LIMITS.CATEGORY_MAX),
          deadline,
          billAmount: Math.max(0, Math.min(BLUEPRINT_LIMITS.AMOUNT_MAX, Number(input.billAmount) || 0)),
          payeeUpiId: clampString(input.payeeUpiId || '', BLUEPRINT_LIMITS.UPI_ID_MAX),
          notes: clampString(input.notes || 'Auto-raised monthly task', BLUEPRINT_LIMITS.TASK_NOTES_MAX),
          status: 'open',
          recurringRuleId: ruleId,
          instanceMonth: currentMonth,
          linkedTxId: '',
          closedAt: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'users', uid, 'recurringTasks', ruleId), {
          lastRaisedMonth: currentMonth,
          updatedAt: serverTimestamp(),
        });

        const notifId = `n_auto_${taskId}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
        const nTitle = clampString(`Monthly Task Raised: ${input.title}`, BLUEPRINT_LIMITS.NOTIF_TITLE_MAX);
        const nBody = clampString(
          `Scheduled for ${deadline}${Number(input.billAmount) > 0 ? ` · Bill ₹${input.billAmount}` : ''}`,
          BLUEPRINT_LIMITS.NOTIF_BODY_MAX
        );
        await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
          userId: uid,
          title: nTitle,
          body: nBody,
          kind: 'auto_raised',
          refId: taskId,
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void sendBrowserPush(nTitle, nBody, { tag: notifId });
      }

      return ruleId;
    } catch (err) {
      captureFirestoreError(err, OperationType.CREATE, path);
      throw err;
    }
  };

  const toggleRecurringRulePause = async (ruleId: string, nextPaused: boolean) => {
    if (!user) return;
    const uid = user.uid;
    const path = `users/${uid}/recurringTasks/${ruleId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'recurringTasks', ruleId), {
        isPaused: nextPaused,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      captureFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteRecurringRule = async (ruleId: string) => {
    if (!user) return;
    const uid = user.uid;
    const path = `users/${uid}/recurringTasks/${ruleId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'recurringTasks', ruleId));
    } catch (err) {
      captureFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const closeTaskPermanently = async (taskId: string, linkedTxId = '') => {
    if (!user) return;
    await closeTaskInternal(user.uid, taskId, linkedTxId);
  };

  const deleteTask = async (taskId: string) => {
    if (!user) return;
    const uid = user.uid;
    const path = `users/${uid}/tasks/${taskId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
    } catch (err) {
      captureFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Notifications Actions
  const markNotificationRead = async (notifId: string) => {
    if (!user) return;
    const uid = user.uid;
    const path = `users/${uid}/notifications/${notifId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'notifications', notifId), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      captureFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const markAllNotificationsRead = async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, 'users', uid, 'notifications', n.id), {
          isRead: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      captureFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications`);
    }
  };

  // Profile Settings
  const updateProfileSettings = async (input: {
    defaultUpiId: string;
    pushAlertsEnabled: boolean;
    themeMode?: 'light' | 'dark';
  }) => {
    if (!user) return;
    const uid = user.uid;
    const path = `users/${uid}`;
    const payload: Record<string, unknown> = {
      defaultUpiId: clampString(input.defaultUpiId, BLUEPRINT_LIMITS.UPI_ID_MAX),
      pushAlertsEnabled: Boolean(input.pushAlertsEnabled),
      updatedAt: serverTimestamp(),
    };
    if (input.themeMode === 'light' || input.themeMode === 'dark') {
      payload.themeMode = input.themeMode;
    }
    try {
      await updateDoc(doc(db, 'users', uid), payload);
    } catch (err) {
      captureFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const updateThemeMode = async (mode: 'light' | 'dark') => {
    if (!user) return;
    const uid = user.uid;
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        themeMode: mode,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      captureFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const sendTestNotification = async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    if (typeof window === 'undefined') {
      return { ok: false, message: 'Notifications require a browser environment.' };
    }

    let perm: NotificationPermission | 'unsupported' =
      'Notification' in window ? Notification.permission : 'unsupported';

    if (perm === 'default' && 'Notification' in window) {
      try {
        perm = await Notification.requestPermission();
      } catch {
        perm = Notification.permission;
      }
    }

    const title = 'TaskLedger Notifications Active';
    const body =
      perm === 'granted'
        ? 'Normal device notifications & deadline reminders are working.'
        : 'In-app banner shown. Allow site notifications in browser settings for lock-screen alerts.';

    if (user) {
      const uid = user.uid;
      const notifId = `n_test_${Date.now()}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
      try {
        await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
          userId: uid,
          title,
          body,
          kind: 'auto_raised',
          refId: 'test_alert',
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (perm === 'granted' && !profile?.pushAlertsEnabled) {
          await updateDoc(doc(db, 'users', uid), {
            pushAlertsEnabled: true,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        captureFirestoreError(err, OperationType.CREATE, `users/${uid}/notifications/${notifId}`);
      }
    }

    const nativeSent = await sendBrowserPush(title, body, {
      force: true,
      tag: `taskledger-test-${Date.now()}`,
    });

    if (perm === 'denied') {
      return {
        ok: false,
        message: 'Browser notifications are blocked in site settings. In-app alert shown.',
      };
    }

    if (perm === 'unsupported') {
      return {
        ok: false,
        message: 'Device push is unsupported in this browser; in-app alert saved.',
      };
    }

    return {
      ok: nativeSent,
      message: nativeSent
        ? 'Notification sent to your device & saved to Notifications!'
        : 'Saved to Notifications! Allow system notifications in browser settings if suppressed.',
    };
  };

  return {
    user,
    authReady,
    dataLoading,
    authError,
    profile,
    transactions,
    tasks,
    recurringRules,
    notifications,
    activeToast,
    dismissToast,
    signInWithGoogle,
    handleSignOut,
    addIncome,
    addExpense,
    settlePendingTransaction,
    deleteTransaction,
    createOneTimeTask,
    createRecurringRule,
    toggleRecurringRulePause,
    deleteRecurringRule,
    closeTaskPermanently,
    deleteTask,
    markNotificationRead,
    markAllNotificationsRead,
    updateProfileSettings,
    updateThemeMode,
    sendTestNotification,
    runAutoRaiseSync,
  };
}
