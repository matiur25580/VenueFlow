export type VendorStatus = "onboarding" | "approved" | "suspended" | "rejected";
export type VendorAssignmentStatus = "invited" | "confirmed" | "declined" | "completed" | "cancelled";
export interface ComplianceDocument {
  type: string;
  verificationStatus: string;
  expiresAt?: Date;
}
export function requiredVendorDocuments(categories: string[]): string[] {
  const required = ["insurance", "business_license"];
  if (categories.includes("catering")) required.push("food_safety");
  return required;
}
export function evaluateVendorCompliance(categories: string[], documents: ComplianceDocument[], now = new Date()) {
  const required = requiredVendorDocuments(categories);
  const missing = required.filter((type) => !documents.some((doc) =>
    doc.type === type && doc.verificationStatus === "verified" && (!doc.expiresAt || doc.expiresAt.getTime() >= now.getTime())
  ));
  return { complete: missing.length === 0, missing, required };
}
const vendorTransitions: Record<VendorStatus, VendorStatus[]> = {
  onboarding: ["approved", "suspended", "rejected"],
  approved: ["suspended"],
  suspended: ["onboarding", "rejected"],
  rejected: []
};
const assignmentTransitions: Record<VendorAssignmentStatus, VendorAssignmentStatus[]> = {
  invited: ["confirmed", "declined", "cancelled"],
  confirmed: ["completed", "cancelled"],
  declined: [],
  completed: [],
  cancelled: []
};
export function canTransitionVendor(from: VendorStatus, to: VendorStatus): boolean {
  return vendorTransitions[from].includes(to);
}
export function canTransitionVendorAssignment(from: VendorAssignmentStatus, to: VendorAssignmentStatus): boolean {
  return assignmentTransitions[from].includes(to);
}
