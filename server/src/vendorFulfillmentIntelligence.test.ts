import { describe, expect, it } from "vitest";
import { summarizeVendorFulfillment } from "./services/vendorFulfillmentIntelligence.js";

describe("M12 vendor fulfillment intelligence", () => {
  it("summarizes assignment outcomes without treating outstanding work as a failure", () => {
    const [summary] = summarizeVendorFulfillment([
      { vendorId: "v1", vendorCode: "VEN-1", legalName: "Stage Co", status: "completed" },
      { vendorId: "v1", vendorCode: "VEN-1", legalName: "Stage Co", status: "cancelled" },
      { vendorId: "v1", vendorCode: "VEN-1", legalName: "Stage Co", status: "invited" },
      { vendorId: "v1", vendorCode: "VEN-1", legalName: "Stage Co", status: "confirmed" }
    ]);
    expect(summary).toMatchObject({
      totalAssignments: 4,
      completed: 1,
      cancelled: 1,
      invited: 1,
      confirmed: 1,
      decidedAssignments: 2,
      completionRate: 50,
      outstandingAssignments: 2
    });
  });

  it("returns a null rate when no assignment has reached a decision", () => {
    const [summary] = summarizeVendorFulfillment([
      { vendorId: "v2", vendorCode: "VEN-2", legalName: "Sound Co", status: "invited" },
      { vendorId: "v2", vendorCode: "VEN-2", legalName: "Sound Co", status: "confirmed" }
    ]);
    expect(summary.completionRate).toBeNull();
    expect(summary.outstandingAssignments).toBe(2);
  });

  it("groups vendors independently and sorts by assignment volume", () => {
    const result = summarizeVendorFulfillment([
      { vendorId: "v1", vendorCode: "A", legalName: "Alpha", status: "completed" },
      { vendorId: "v2", vendorCode: "B", legalName: "Beta", status: "completed" },
      { vendorId: "v2", vendorCode: "B", legalName: "Beta", status: "declined" }
    ]);
    expect(result.map((item) => item.vendorId)).toEqual(["v2", "v1"]);
    expect(result[0].completionRate).toBe(50);
  });

  it("returns an empty result for an empty period", () => {
    expect(summarizeVendorFulfillment([])).toEqual([]);
  });
});
