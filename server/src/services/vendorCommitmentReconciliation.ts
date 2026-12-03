export type VendorExpenseStatus="proposed"|"approved"|"paid"|"rejected";
export type VendorCommitmentInput={assignmentId:string;vendorName:string;agreedAmount?:number;currency:string;expenses:Array<{amount:number;currency:string;status:VendorExpenseStatus}>};
export function reconcileVendorCommitments(rows:VendorCommitmentInput[]){
 return rows.map(row=>{
  const committed=row.expenses.filter(x=>x.status==="approved"||x.status==="paid");
  const proposed=row.expenses.filter(x=>x.status==="proposed");
  const currencies=new Set([...committed,...proposed].map(x=>x.currency.toUpperCase()));
  const mismatch=[...currencies].some(x=>x!==row.currency.toUpperCase());
  const committedAmount=committed.reduce((sum,x)=>sum+x.amount,0);
  const paidAmount=committed.filter(x=>x.status==="paid").reduce((sum,x)=>sum+x.amount,0);
  const proposedAmount=proposed.reduce((sum,x)=>sum+x.amount,0);
  const valid=[row.agreedAmount,...row.expenses.map(x=>x.amount)].filter((x):x is number=>x!==undefined);
  if(valid.some(x=>!Number.isFinite(x)||x<0))throw new Error("Vendor commitment amounts must be finite and non-negative");
  const variance=row.agreedAmount===undefined||mismatch?null:Math.round((row.agreedAmount-committedAmount)*100)/100;
  return {assignmentId:row.assignmentId,vendorName:row.vendorName,currency:row.currency.toUpperCase(),agreedAmount:row.agreedAmount??null,committedAmount:Math.round(committedAmount*100)/100,paidAmount:Math.round(paidAmount*100)/100,proposedAmount:Math.round(proposedAmount*100)/100,expenseCount:row.expenses.length,variance,status:mismatch?"currency_mismatch":row.agreedAmount===undefined?"agreement_not_recorded":variance!>0?"under_committed":variance!<0?"over_committed":"reconciled"};
 });
}
