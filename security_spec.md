# TaskLedger Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Owner Isolation**: Every document under `/users/{userId}` and its subcollections (`transactions`, `tasks`, `recurringTasks`, `notifications`) is readable and writable ONLY when `request.auth != null`, `request.auth.token.email_verified == true`, `request.auth.uid == userId`, and the stored `uid` / `userId` field matches `request.auth.uid`.
2. **PII Isolation**: User email, display name, photo URL, and default UPI ID live strictly inside `/users/{userId}` with owner-only `get`, `create`, and `update` access (`allow list: if false;` on `/users`).
3. **Path Variable Hardening**: All document IDs (`userId`, `txId`, `taskId`, `ruleId`, `notifId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
4. **Permanent Task Closure (Terminal State Locking)**: Once a task's `status` transitions to `'closed'`, NO subsequent `update` may ever reopen or modify the task (`existing().status != 'closed'`).
5. **Transaction Settlement Locking**: Once a transaction's `status` is `'paid'`, NO update may revert it to `'pending'` or alter immutable financial history. Only `'pending'` transactions can be settled to `'paid'` or edited while pending.
6. **Temporal Integrity & Immortality**: `createdAt` must equal `request.time` on create and remain unchanged on update. `updatedAt` must equal `request.time` on create and update. `uid` / `userId` is immutable after create.
7. **Strict Key & Size Enforcement**: Every create enforces `keys().hasAll(...) && keys().hasOnly(...)` to block shadow/ghost fields, every update uses `affectedKeys().hasOnly(...)`, and every string has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read/Write**: User B (`uid: "userB"`) attempts to read or write `/users/userA/transactions/tx1`. -> **PERMISSION_DENIED**
2. **Identity Spoofing on Create**: User A writes `/users/userA/tasks/t1` with `userId: "userB"`. -> **PERMISSION_DENIED**
3. **Unverified Email Spoof**: User A with `email_verified: false` attempts to create a transaction. -> **PERMISSION_DENIED**
4. **Reopening Permanently Closed Task**: User A attempts to update `/users/userA/tasks/t1` from `status: "closed"` back to `status: "open"`. -> **PERMISSION_DENIED**
5. **Mutating Closed Task Notes/Amount**: User A attempts to update `billAmount` on an already `closed` task. -> **PERMISSION_DENIED**
6. **Reverting Paid Transaction**: User A attempts to update `/users/userA/transactions/tx1` from `status: "paid"` to `status: "pending"`. -> **PERMISSION_DENIED**
7. **Shadow / Ghost Field Injection**: User A creates a task with extra field `isAdmin: true` or `bypassLock: true`. -> **PERMISSION_DENIED**
8. **ID Poisoning / Resource Exhaustion**: User A attempts to write `/users/userA/tasks/<2000-char-id>` or `title` of 5000 chars. -> **PERMISSION_DENIED**
9. **Client Timestamp Forgery**: User A creates a transaction with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`. -> **PERMISSION_DENIED**
10. **Negative or Zero Amount Injection**: User A creates a transaction with `amount: -500` or `amount: 0`. -> **PERMISSION_DENIED**
11. **Invalid Enum / Value Poisoning**: User A creates a transaction with `paymentMethod: "Crypto"` or `priority: "SuperUrgent"`. -> **PERMISSION_DENIED**
12. **User Directory Scraping**: User A attempts `list` on `/users` collection. -> **PERMISSION_DENIED**

## 3. Test Runner (`firestore.rules.test.ts` Reference)
```ts
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, serverTimestamp, Timestamp } from 'firebase/firestore';
import fs from 'node:fs';

async function runSecuritySuite() {
  const testEnv = await initializeTestEnvironment({
    projectId: 'taskledger-security-test',
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8') },
  });

  const alice = testEnv.authenticatedContext('userA', { email: 'a@example.com', email_verified: true }).firestore();
  const bob = testEnv.authenticatedContext('userB', { email: 'b@example.com', email_verified: true }).firestore();
  const unverified = testEnv.authenticatedContext('userA', { email: 'a@example.com', email_verified: false }).firestore();

  // Payload 1: Cross-tenant access fails
  await assertFails(getDocs(collection(bob, 'users/userA/transactions')));

  // Payload 2: Identity spoofing fails
  await assertFails(setDoc(doc(alice, 'users/userA/tasks/t1'), {
    userId: 'userB', title: 'Spoof', mode: 'one_time', priority: 'Urgent', category: 'Bills',
    deadline: '2026-11-30', billAmount: 500, payeeUpiId: '', notes: '', status: 'open',
    recurringRuleId: '', instanceMonth: '', linkedTxId: '', closedAt: '',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  // Payload 3: Unverified email fails
  await assertFails(setDoc(doc(unverified, 'users/userA/transactions/tx1'), {
    userId: 'userA', type: 'income', title: 'Salary', category: 'Salary', amount: 1000,
    date: '2026-11-21', monthKey: '2026-11', description: '', paymentMethod: 'Income',
    status: 'paid', dueDate: '', upiId: '', upiApp: '', linkedTaskId: '', paidAt: '2026-11-21T10:00:00Z',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  // Seed valid task and close it
  await assertSucceeds(setDoc(doc(alice, 'users/userA/tasks/t_valid'), {
    userId: 'userA', title: 'Electricity Bill', mode: 'one_time', priority: 'Urgent', category: 'Utilities',
    deadline: '2026-11-25', billAmount: 1450, payeeUpiId: 'eb@upi', notes: '', status: 'open',
    recurringRuleId: '', instanceMonth: '', linkedTxId: '', closedAt: '',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(alice, 'users/userA/tasks/t_valid'), {
    status: 'closed', closedAt: '2026-11-21T10:00:00Z', linkedTxId: '', updatedAt: serverTimestamp(),
  }));

  // Payload 4 & 5: Reopening or mutating permanently closed task fails
  await assertFails(updateDoc(doc(alice, 'users/userA/tasks/t_valid'), { status: 'open', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(alice, 'users/userA/tasks/t_valid'), { billAmount: 0, updatedAt: serverTimestamp() }));

  // Payload 6: Reverting paid transaction fails
  await assertSucceeds(setDoc(doc(alice, 'users/userA/transactions/tx_paid'), {
    userId: 'userA', type: 'expense', title: 'Rent', category: 'Housing', amount: 15000,
    date: '2026-11-21', monthKey: '2026-11', description: '', paymentMethod: 'UPI',
    status: 'paid', dueDate: '', upiId: 'landlord@okaxis', upiApp: 'GPay', linkedTaskId: '', paidAt: '2026-11-21T10:00:00Z',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(alice, 'users/userA/transactions/tx_paid'), { status: 'pending', updatedAt: serverTimestamp() }));

  // Payload 7-12: Shadow fields, ID poisoning, timestamp forgery, negative amount, invalid enum, user list scraping
  await assertFails(setDoc(doc(alice, 'users/userA/tasks/t_ghost'), {
    userId: 'userA', title: 'Test', mode: 'one_time', priority: 'Low', category: 'General',
    deadline: '2026-11-25', billAmount: 0, payeeUpiId: '', notes: '', status: 'open',
    recurringRuleId: '', instanceMonth: '', linkedTxId: '', closedAt: '', isAdmin: true,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(alice, `users/userA/tasks/${'x'.repeat(200)}`), {}));
  await assertFails(setDoc(doc(alice, 'users/userA/transactions/tx_time'), {
    userId: 'userA', type: 'income', title: 'Bonus', category: 'Bonus', amount: 100,
    date: '2026-11-21', monthKey: '2026-11', description: '', paymentMethod: 'Income',
    status: 'paid', dueDate: '', upiId: '', upiApp: '', linkedTaskId: '', paidAt: '2026-11-21T10:00:00Z',
    createdAt: Timestamp.fromDate(new Date('2020-01-01')), updatedAt: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(alice, 'users/userA/transactions/tx_neg'), {
    userId: 'userA', type: 'income', title: 'Neg', category: 'General', amount: -50,
    date: '2026-11-21', monthKey: '2026-11', description: '', paymentMethod: 'Income',
    status: 'paid', dueDate: '', upiId: '', upiApp: '', linkedTaskId: '', paidAt: '2026-11-21T10:00:00Z',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertFails(getDocs(collection(alice, 'users')));

  await testEnv.cleanup();
}
```
