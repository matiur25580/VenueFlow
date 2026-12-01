export type TaskStatus = "planned" | "in_progress" | "blocked" | "done" | "cancelled";
export type CrewStatus = "invited" | "confirmed" | "checked_in" | "checked_out" | "cancelled";
export type IncidentStatus = "open" | "triaged" | "resolved" | "closed";
const taskTransitions: Record<TaskStatus, TaskStatus[]> = {
  planned: ["in_progress", "cancelled"],
  in_progress: ["blocked", "done", "planned"],
  blocked: ["in_progress", "cancelled"],
  done: [],
  cancelled: []
};
const crewTransitions: Record<CrewStatus, CrewStatus[]> = {
  invited: ["confirmed", "cancelled"],
  confirmed: ["checked_in", "cancelled"],
  checked_in: ["checked_out"],
  checked_out: [],
  cancelled: []
};
const incidentTransitions: Record<IncidentStatus, IncidentStatus[]> = {
  open: ["triaged"],
  triaged: ["resolved"],
  resolved: ["closed"],
  closed: []
};
export function canTransitionTask(from: TaskStatus, to: TaskStatus) { return taskTransitions[from].includes(to); }
export function canTransitionCrew(from: CrewStatus, to: CrewStatus) { return crewTransitions[from].includes(to); }
export function canTransitionIncident(from: IncidentStatus, to: IncidentStatus) { return incidentTransitions[from].includes(to); }
export function canCloseEvent(input: { eventStatus: string; tasks: TaskStatus[]; crew: CrewStatus[]; incidents: IncidentStatus[]; checklistComplete: boolean }) {
  return input.eventStatus === "completed"
    && input.tasks.every((status) => status === "done" || status === "cancelled")
    && input.crew.every((status) => status === "checked_out" || status === "cancelled")
    && input.incidents.every((status) => status === "closed")
    && input.checklistComplete;
}
