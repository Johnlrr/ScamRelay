import type { Schema } from './api';

export type AgentStep = Schema<'AgentStep'>;
export type RelatedItem = Schema<'RelatedItem'>;
export type DefenseProposal = Schema<'DefenseProposal'>;
export type AgentRunView = Schema<'AgentRunView'>;
export type CaseSummary = Schema<'CaseSummary'>;
export type CaseDetail = Schema<'CaseDetail'>;
export type Features = Schema<'FeaturesResponse'>;
export type CreateCaseRequest = Schema<'CreateCaseRequest'>;
export type CaseDecision = Schema<'CaseDecisionRequest'>;
export type RiskRequest = Schema<'RiskAssessRequest'>;
export type RiskResult = Schema<'RiskAssessResponse'>;
export type AgentName = AgentStep['agent'];
export type StepKind = AgentStep['kind'];
export type CaseStatus = CaseSummary['status'];
export type Classification = NonNullable<CaseSummary['classification']>;
export type Novelty = NonNullable<CaseSummary['novelty']>;

export const classificationLabels: Record<Classification, string> = { SUSPECTED_FRAUD: 'Nghi lừa đảo', LIKELY_LEGIT: 'Có vẻ hợp lệ', UNCERTAIN: 'Chưa rõ' };
export const caseStatusLabels: Record<CaseStatus, string> = { NEW: 'Mới tiếp nhận', INVESTIGATING: 'Đang điều tra', NEEDS_REVIEW: 'Chờ chuyên viên', APPROVED: 'Đã duyệt', REJECTED: 'Đã từ chối', MORE_INFO: 'Cần bổ sung', FAILED: 'Chưa hoàn tất' };
export const noveltyLabels: Record<Novelty, string> = { KNOWN: 'Đã biết', EVOLUTION: 'Biến thể mới', NEW: 'Thủ đoạn mới' };
