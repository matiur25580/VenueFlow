import { describe, expect, it } from "vitest";
import { canCloseEvent, canTransitionCrew, canTransitionIncident, canTransitionTask } from "./eventDelivery.js";
describe("event delivery lifecycle", () => {
  it("guards task execution and terminal states", () => {
    expect(canTransitionTask("planned", "in_progress")).toBe(true);
    expect(canTransitionTask("blocked", "done")).toBe(false);
    expect(canTransitionTask("done", "in_progress")).toBe(false);
  });
  it("guards crew shift progression", () => {
    expect(canTransitionCrew("invited", "confirmed")).toBe(true);
    expect(canTransitionCrew("confirmed", "checked_in")).toBe(true);
    expect(canTransitionCrew("checked_in", "checked_out")).toBe(true);
    expect(canTransitionCrew("checked_out", "confirmed")).toBe(false);
  });
  it("requires incident triage and resolution before closure", () => {
    expect(canTransitionIncident("open", "triaged")).toBe(true);
    expect(canTransitionIncident("triaged", "resolved")).toBe(true);
    expect(canTransitionIncident("open", "closed")).toBe(false);
  });
  it("blocks event closeout while delivery obligations remain", () => {
    const base: Parameters<typeof canCloseEvent>[0] = { eventStatus: "completed", tasks: ["done"], crew: ["checked_out"], incidents: ["closed"], checklistComplete: true };
    expect(canCloseEvent(base)).toBe(true);
    expect(canCloseEvent({ ...base, incidents: ["resolved"] })).toBe(false);
    expect(canCloseEvent({ ...base, tasks: ["in_progress"] })).toBe(false);
    expect(canCloseEvent({ ...base, checklistComplete: false })).toBe(false);
  });
});
