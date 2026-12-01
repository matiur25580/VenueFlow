import { describe, expect, it } from "vitest";
import { canTransitionVendor, canTransitionVendorAssignment, evaluateVendorCompliance } from "./vendorCompliance.js";

const now = new Date("2026-12-01T00:00:00.000Z");
describe("vendor compliance qualification", () => {
  it("requires verified insurance and business license", () => {
    const result = evaluateVendorCompliance(["security"], [
      { type: "insurance", verificationStatus: "verified" }
    ], now);
    expect(result.complete).toBe(false);
    expect(result.missing).toEqual(["business_license"]);
  });
  it("requires food safety proof for catering vendors", () => {
    const docs = ["insurance", "business_license"].map(type => ({ type, verificationStatus: "verified" }));
    expect(evaluateVendorCompliance(["catering"], docs, now).missing).toEqual(["food_safety"]);
  });
  it("rejects expired evidence even when marked verified", () => {
    const docs = ["insurance", "business_license"].map(type => ({ type, verificationStatus: "verified", expiresAt: new Date("2026-11-30T00:00:00.000Z") }));
    expect(evaluateVendorCompliance(["production"], docs, now).complete).toBe(false);
  });
  it("permits only guarded vendor and assignment transitions", () => {
    expect(canTransitionVendor("onboarding", "approved")).toBe(true);
    expect(canTransitionVendor("approved", "onboarding")).toBe(false);
    expect(canTransitionVendor("rejected", "onboarding")).toBe(false);
    expect(canTransitionVendorAssignment("invited", "confirmed")).toBe(true);
    expect(canTransitionVendorAssignment("confirmed", "completed")).toBe(true);
    expect(canTransitionVendorAssignment("completed", "confirmed")).toBe(false);
  });
});
