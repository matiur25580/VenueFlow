import {describe,it,expect} from "vitest";
import {reconcileVendorCommitments} from "./services/vendorCommitmentReconciliation.js";
describe("M11 vendor commitment reconciliation",()=>{
 it("compares approved and paid expense totals with the agreed amount",()=>{
  const [x]=reconcileVendorCommitments([{assignmentId:"a",vendorName:"Sound Co",agreedAmount:1000,currency:"USD",expenses:[{amount:400,currency:"USD",status:"approved"},{amount:200,currency:"USD",status:"paid"},{amount:100,currency:"USD",status:"proposed"},{amount:50,currency:"USD",status:"rejected"}]}]);
  expect(x).toMatchObject({committedAmount:600,paidAmount:200,proposedAmount:100,variance:400,status:"under_committed"});
 });
 it("does not compare amounts across currencies",()=>{
  const [x]=reconcileVendorCommitments([{assignmentId:"a",vendorName:"Caterer",agreedAmount:1000,currency:"USD",expenses:[{amount:100,currency:"EUR",status:"paid"}]}]);
  expect(x.variance).toBeNull();expect(x.status).toBe("currency_mismatch");
 });
 it("reports missing agreements without inventing a variance",()=>{
  const [x]=reconcileVendorCommitments([{assignmentId:"a",vendorName:"Crew",currency:"USD",expenses:[]}]);
  expect(x.variance).toBeNull();expect(x.status).toBe("agreement_not_recorded");
 });
 it("rejects invalid monetary values",()=>expect(()=>reconcileVendorCommitments([{assignmentId:"a",vendorName:"X",agreedAmount:-1,currency:"USD",expenses:[]}])).toThrow());
});
