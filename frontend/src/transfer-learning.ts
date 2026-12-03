import { useSyncExternalStore } from 'react';
import type { Schema } from './api';

type Transaction = Schema<'TransactionView'>;
type Learning = { before?: Transaction; after?: Transaction; caseId?: string; approvedRuleId?: string };
const empty: Learning = {};
const records = new Map<string, Learning>();
const listeners = new Set<() => void>();
const publish = (scope: string, record: Learning) => { records.set(scope, record); listeners.forEach(listener => listener()); };
export function getLearning(scope: string) { return records.get(scope) ?? empty; }
export function recordReportedTransfer(scope: string, before: Transaction, caseId: string) {
  if (before.status === 'COMMITTED') publish(scope, { before: structuredClone(before), caseId });
}
export function recordDefenseApproval(scope: string, caseId: string, ruleId: string | null, action?: string) {
  const current = getLearning(scope);
  if (current.caseId === caseId && ruleId && current.approvedRuleId !== ruleId && (action === 'NEW_RULE' || action === 'UPDATE')) publish(scope, { ...current, approvedRuleId: ruleId, after: undefined });
}
export function recordTransferResult(scope: string, after: Transaction) {
  const current = getLearning(scope), before = current.before;
  if (before && current.approvedRuleId && after.id !== before.id && after.decision && after.matched_rule_id === current.approvedRuleId
      && after.amount_vnd === before.amount_vnd && after.to_account_id === before.to_account_id && after.transfer_note === before.transfer_note) {
    publish(scope, { ...current, after: structuredClone(after) });
  }
}
export function useTransferLearning(scope: string) {
  return useSyncExternalStore(callback => { listeners.add(callback); return () => listeners.delete(callback); }, () => getLearning(scope));
}
