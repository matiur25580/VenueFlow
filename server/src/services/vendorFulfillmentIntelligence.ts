export type VendorFulfillmentStatus = "invited" | "confirmed" | "declined" | "completed" | "cancelled";

export interface VendorFulfillmentAssignment {
  vendorId: string;
  vendorCode: string;
  legalName: string;
  status: VendorFulfillmentStatus;
}

export function summarizeVendorFulfillment(assignments: VendorFulfillmentAssignment[]) {
  const groups = new Map<string, {
    vendorId: string;
    vendorCode: string;
    legalName: string;
    totalAssignments: number;
    completed: number;
    declined: number;
    cancelled: number;
    invited: number;
    confirmed: number;
  }>();

  for (const assignment of assignments) {
    const current = groups.get(assignment.vendorId) ?? {
      vendorId: assignment.vendorId,
      vendorCode: assignment.vendorCode,
      legalName: assignment.legalName,
      totalAssignments: 0,
      completed: 0,
      declined: 0,
      cancelled: 0,
      invited: 0,
      confirmed: 0
    };
    current.totalAssignments += 1;
    current[assignment.status] += 1;
    groups.set(assignment.vendorId, current);
  }

  return [...groups.values()].map((vendor) => {
    const decided = vendor.completed + vendor.declined + vendor.cancelled;
    return {
      ...vendor,
      decidedAssignments: decided,
      completionRate: decided === 0 ? null : Math.round((vendor.completed / decided) * 10000) / 100,
      outstandingAssignments: vendor.invited + vendor.confirmed
    };
  }).sort((a, b) => b.totalAssignments - a.totalAssignments || a.legalName.localeCompare(b.legalName));
}
