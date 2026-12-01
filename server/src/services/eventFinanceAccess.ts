export type ExpenseStatus="proposed"|"approved"|"paid"|"rejected";
const transitions:Record<ExpenseStatus,ExpenseStatus[]>={proposed:["approved","rejected"],approved:["paid","rejected"],paid:[],rejected:[]};
export function canTransitionExpense(from:ExpenseStatus,to:ExpenseStatus){return transitions[from].includes(to);}
export function calculateBudget(input:{budget:number;expenses:Array<{amount:number;status:ExpenseStatus}>}){const committed=input.expenses.filter(x=>x.status==="approved"||x.status==="paid").reduce((s,x)=>s+x.amount,0);const paid=input.expenses.filter(x=>x.status==="paid").reduce((s,x)=>s+x.amount,0);return {budget:input.budget,committed,paid,remaining:input.budget-committed,utilizationPercent:input.budget===0?0:Math.round(committed/input.budget*10000)/100};}
export function canRegisterAttendee(input:{capacity:number;expectedAttendance:number;registered:number}){return input.registered<input.capacity&&input.registered<input.expectedAttendance;}
