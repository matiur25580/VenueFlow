export type IncidentStatus = "reported" | "assigned" | "action_recorded" | "review_pending" | "resolved" | "reopened";
const transitions: Record<IncidentStatus, IncidentStatus[]> = {
 reported: ["assigned"], assigned: ["action_recorded"], action_recorded: ["review_pending"], review_pending: ["resolved", "reopened"], resolved: ["reopened"], reopened: ["assigned"]
};
export function canTransitionIncident(from: IncidentStatus, to: IncidentStatus) { return transitions[from]?.includes(to) ?? false; }
export function blocksEventCloseout(severity: string, status: string) { return severity === "critical" && status !== "resolved"; }
export function canReviewIncident(reporterId: string, reviewerId: string, status: string, decision: string) { return reporterId !== reviewerId && status === "review_pending" && ["resolved", "reopened"].includes(decision); }
