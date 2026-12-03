import { describe, expect, it } from "vitest";
import { canIndependentlyApprove, canTransitionIncidentCase } from "./incidentCasePolicy.js";
describe("M13 incident case governance", () => {
  it("allows only the declared forward workflow and rework loop", () => {
    expect(canTransitionIncidentCase("reported", "assigned")).toBe(true);
    expect(canTransitionIncidentCase("assigned", "action_recorded")).toBe(true);
    expect(canTransitionIncidentCase("action_recorded", "review_pending")).toBe(true);
    expect(canTransitionIncidentCase("review_pending", "resolved")).toBe(true);
    expect(canTransitionIncidentCase("review_pending", "reopened")).toBe(true);
    expect(canTransitionIncidentCase("resolved", "reported")).toBe(false);
    expect(canTransitionIncidentCase("reported", "resolved")).toBe(false);
  });
  it("requires a reviewer distinct from both reporter and action owner", () => {
    expect(canIndependentlyApprove({ reviewerId: "r", reporterId: "p", actionOwnerId: "a" })).toBe(true);
    expect(canIndependentlyApprove({ reviewerId: "p", reporterId: "p", actionOwnerId: "a" })).toBe(false);
    expect(canIndependentlyApprove({ reviewerId: "a", reporterId: "p", actionOwnerId: "a" })).toBe(false);
  });
});
