import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeDashboard } from './components/HomeDashboard';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { PhoneFrameShell } from './components/PhoneFrameShell';
import { ProfileView } from './components/ProfileView';
import { StatsView } from './components/StatsView';
import { TasksSubView, TasksView } from './components/TasksView';
import { TransactionsSection, TransactionsView } from './components/TransactionsView';
import { useTaskLedgerData } from './hooks/useTaskLedgerData';
import { NavTab, PrefillExpenseDraft, TaskItem } from './types';
import { getCurrentMonthKey, getTimeGreeting } from './utils/formatters';

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('taskledger_theme');
  if (stored === 'dark' || stored === 'light') return stored;
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyThemeToDocument(mode: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', mode === 'dark' ? '#0D0C14' : '#7B5CFA');
  }
  try {
    window.localStorage.setItem('taskledger_theme', mode);
  } catch {
    // ignore storage quota errors
  }
}

function TaskLedgerShell() {
  const {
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
  } = useTaskLedgerData();

  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(getInitialTheme);
  const syncedRemoteThemeRef = useRef<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [txInitialSection, setTxInitialSection] = useState<TransactionsSection>('income');
  const [tasksInitialSubView, setTasksInitialSubView] = useState<TasksSubView>('list');
  const [prefillDraft, setPrefillDraft] = useState<PrefillExpenseDraft | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    applyThemeToDocument(themeMode);
  }, [themeMode]);

  useEffect(() => {
    if (!user) {
      syncedRemoteThemeRef.current = null;
      return;
    }
    if (
      profile?.themeMode &&
      (profile.themeMode === 'light' || profile.themeMode === 'dark') &&
      syncedRemoteThemeRef.current !== `${user.uid}_${profile.themeMode}`
    ) {
      syncedRemoteThemeRef.current = `${user.uid}_${profile.themeMode}`;
      setThemeMode(profile.themeMode);
    }
  }, [user, profile?.themeMode]);

  const handleToggleTheme = useCallback(() => {
    const next: 'light' | 'dark' = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    if (user) {
      syncedRemoteThemeRef.current = `${user.uid}_${next}`;
      void updateThemeMode(next);
    }
  }, [themeMode, user, updateThemeMode]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navigateToTransactions = (sec: TransactionsSection) => {
    setTxInitialSection(sec);
    setActiveTab('pay');
  };

  const navigateToTasks = (sub: TasksSubView) => {
    setTasksInitialSubView(sub);
    setActiveTab('tasks');
  };

  const handlePayTask = (task: TaskItem) => {
    setPrefillDraft({
      title: task.title,
      category: task.category || 'Bills',
      amount: task.billAmount > 0 ? String(task.billAmount) : '',
      description: task.notes || `Bill payment for ${task.title}`,
      upiId: task.payeeUpiId || profile?.defaultUpiId || '',
      linkedTaskId: task.id,
    });
    setTxInitialSection('expenditures');
    setActiveTab('pay');
  };

  const handleEnablePushFromDrawer = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore permission prompt error
      }
    }
    await updateProfileSettings({
      defaultUpiId: profile?.defaultUpiId || '',
      pushAlertsEnabled: true,
      themeMode,
    });
  };

  if (!authReady) {
    return (
      <PhoneFrameShell
        activeTab="home"
        onSelectTab={() => {}}
        topTitle={getTimeGreeting()}
        unreadCount={0}
        onOpenNotifications={() => {}}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
        hideChrome
      >
        <div className="h-full flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <div className="w-10 h-10 rounded-full border-4 border-[#7B5CFA]/25 border-t-[#7B5CFA] dark:border-[#8B6EFF]/25 dark:border-t-[#8B6EFF] animate-spin mx-auto" />
            <p className="text-sm font-semibold text-[#6E6A7C] dark:text-[#9D97B0]">Loading...</p>
          </div>
        </div>
      </PhoneFrameShell>
    );
  }

  if (!user) {
    return (
      <PhoneFrameShell
        activeTab="home"
        onSelectTab={() => {}}
        topTitle={getTimeGreeting()}
        unreadCount={0}
        onOpenNotifications={() => {}}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
        hideChrome
      >
        <AuthScreen
          onSignIn={signInWithGoogle}
          authError={authError}
          themeMode={themeMode}
          onToggleTheme={handleToggleTheme}
        />
      </PhoneFrameShell>
    );
  }

  const getTopBarProps = () => {
    switch (activeTab) {
      case 'home':
        return {
          topTitle: getTimeGreeting(),
          showBack: false,
        };
      case 'pay':
        return {
          topTitle: 'Transactions',
          showBack: true,
        };
      case 'tasks':
        return {
          topTitle: tasksInitialSubView === 'create' ? 'Add New Task' : 'Task Schedule',
          showBack: true,
        };
      case 'stats':
        return {
          topTitle: 'Analytics',
          showBack: true,
        };
      case 'profile':
        return {
          topTitle: 'Preferences',
          showBack: true,
        };
    }
  };

  const topBarProps = getTopBarProps();

  return (
    <PhoneFrameShell
      activeTab={activeTab}
      onSelectTab={(tab) => {
        if (tab === 'tasks') setTasksInitialSubView('list');
        if (tab === 'pay' && !prefillDraft) setTxInitialSection('income');
        setActiveTab(tab);
      }}
      topTitle={topBarProps.topTitle}
      showBack={topBarProps.showBack}
      onBack={() => setActiveTab('home')}
      onQuickAdd={() => navigateToTasks('create')}
      unreadCount={unreadCount}
      onOpenNotifications={() => setNotificationsOpen(true)}
      themeMode={themeMode}
      onToggleTheme={handleToggleTheme}
      toast={activeToast}
      onDismissToast={dismissToast}
    >
      {dataLoading ? (
        <div className="p-4 space-y-4">
          <div className="h-24 rounded-[26px] bg-white/80 dark:bg-[#171522] animate-pulse" />
          <div className="h-44 rounded-[28px] bg-white/80 dark:bg-[#171522] animate-pulse" />
          <div className="h-36 rounded-[26px] bg-white/80 dark:bg-[#171522] animate-pulse" />
        </div>
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeDashboard
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              transactions={transactions}
              tasks={tasks}
              onOpenTransactions={() => navigateToTransactions('income')}
              onOpenPendingDues={() => navigateToTransactions('pending')}
              onOpenTaskCreation={() => navigateToTasks('create')}
              onOpenTasksList={() => navigateToTasks('list')}
              onPayTask={handlePayTask}
              onCloseTask={(taskId) => closeTaskPermanently(taskId)}
            />
          )}

          {activeTab === 'pay' && (
            <TransactionsView
              initialSection={txInitialSection}
              defaultUpiId={profile?.defaultUpiId || ''}
              prefillDraft={prefillDraft}
              onClearPrefill={() => setPrefillDraft(null)}
              transactions={transactions}
              onAddIncome={addIncome}
              onAddExpense={addExpense}
              onSettlePending={settlePendingTransaction}
              onDeleteTransaction={deleteTransaction}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              initialSubView={tasksInitialSubView}
              tasks={tasks}
              recurringRules={recurringRules}
              onCreateOneTime={createOneTimeTask}
              onCreateRecurringRule={createRecurringRule}
              onToggleRulePause={toggleRecurringRulePause}
              onDeleteRule={deleteRecurringRule}
              onCloseTask={(taskId) => closeTaskPermanently(taskId)}
              onDeleteTask={deleteTask}
              onPayTask={handlePayTask}
              onSyncNow={() => runAutoRaiseSync(true)}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              transactions={transactions}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              profile={profile}
              themeMode={themeMode}
              onToggleTheme={handleToggleTheme}
              onSaveSettings={updateProfileSettings}
              onManualSync={() => runAutoRaiseSync(true)}
              onSendTestNotification={sendTestNotification}
              onSignOut={handleSignOut}
            />
          )}
        </>
      )}

      <NotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
        pushAlertsEnabled={Boolean(profile?.pushAlertsEnabled)}
        onEnablePush={handleEnablePushFromDrawer}
        onSendTestNotification={sendTestNotification}
      />
    </PhoneFrameShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TaskLedgerShell />
    </ErrorBoundary>
  );
}
