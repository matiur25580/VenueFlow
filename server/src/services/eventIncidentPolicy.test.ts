import { describe, expect, it } from "vitest";
import { blocksEventCloseout, canReviewIncident, canTransitionIncident } from "./eventIncidentPolicy.js";
describe("event incident response policy", () => {
 it("enforces ordered incident lifecycle transitions", () => {
  expect(canTransitionIncident("reported","assigned")).toBe(true);
  expect(canTransitionIncident("assigned","action_recorded")).toBe(true);
  expect(canTransitionIncident("action_recorded","review_pending")).toBe(true);
  expect(canTransitionIncident("reported","resolved")).toBe(false);
  expect(canTransitionIncident("resolved","assigned")).toBe(false);
  expect(canTransitionIncident("resolved","reopened")).toBe(true);
 });
 it("blocks event closeout for critical incidents not resolved", () => {
  expect(blocksEventCloseout("critical","review_pending")).toBe(true);
  expect(blocksEventCloseout("critical","reopened")).toBe(true);
  expect(blocksEventCloseout("critical","resolved")).toBe(false);
  expect(blocksEventCloseout("low","reported")).toBe(false);
 });
 it("requires an independent reviewer", () => {
  expect(canReviewIncident("reporter","reviewer","review_pending","resolved")).toBe(true);
  expect(canReviewIncident("reporter","reporter","review_pending","resolved")).toBe(false);
  expect(canReviewIncident("reporter","reviewer","assigned","resolved")).toBe(false);
 });
});
