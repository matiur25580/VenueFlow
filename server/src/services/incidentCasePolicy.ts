export type IncidentCaseStatus = "reported" | "assigned" | "action_recorded" | "review_pending" | "resolved" | "reopened";
const transitions: Record<IncidentCaseStatus, IncidentCaseStatus[]> = {
  reported: ["assigned"],
  assigned: ["action_recorded"],
  action_recorded: ["review_pending"],
  review_pending: ["resolved", "reopened"],
  resolved: [],
  reopened: ["assigned"]
};
export function canTransitionIncidentCase(from: IncidentCaseStatus, to: IncidentCaseStatus) {
  return transitions[from].includes(to);
}
export function canIndependentlyApprove(input: { reviewerId: string; reporterId: string; actionOwnerId?: string }) {
  return input.reviewerId !== input.reporterId && input.reviewerId !== input.actionOwnerId;
}
