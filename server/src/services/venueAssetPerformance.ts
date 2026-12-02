export type AssetStatus = "active" | "maintenance" | "retired";
export type WorkOrderStatus = "open" | "in_progress" | "completed" | "cancelled";
const assetTransitions: Record<AssetStatus, AssetStatus[]> = { active:["maintenance","retired"], maintenance:["active","retired"], retired:[] };
const workOrderTransitions: Record<WorkOrderStatus, WorkOrderStatus[]> = { open:["in_progress","cancelled"], in_progress:["completed","cancelled"], completed:[], cancelled:[] };
export function canTransitionAsset(from:AssetStatus,to:AssetStatus){return assetTransitions[from].includes(to);}
export function canTransitionWorkOrder(from:WorkOrderStatus,to:WorkOrderStatus){return workOrderTransitions[from].includes(to);}
export function calculateEventPerformance(input:{expectedAttendance:number;registered:number;checkedIn:number;tasks:Array<string>;crew:Array<string>;incidents:Array<string>;budget:number;committed:number;paid:number}){
 const taskDone=input.tasks.filter(x=>x==="done").length, taskTerminal=input.tasks.filter(x=>x==="done"||x==="cancelled").length;
 const crewDone=input.crew.filter(x=>x==="checked_out").length, crewTerminal=input.crew.filter(x=>x==="checked_out"||x==="cancelled").length;
 const incidentsClosed=input.incidents.filter(x=>x==="closed").length;
 const attendanceRate=input.expectedAttendance>0?Math.round(input.checkedIn/input.expectedAttendance*10000)/100:0;
 const taskCompletionRate=input.tasks.length?Math.round(taskDone/input.tasks.length*10000)/100:100;
 const crewCloseoutRate=input.crew.length?Math.round(crewDone/input.crew.length*10000)/100:100;
 const incidentClosureRate=input.incidents.length?Math.round(incidentsClosed/input.incidents.length*10000)/100:100;
 const budgetUtilization=input.budget>0?Math.round(input.committed/input.budget*10000)/100: null;
 const score=Math.round((taskCompletionRate*0.35)+(crewCloseoutRate*0.2)+(incidentClosureRate*0.25)+(Math.min(attendanceRate,100)*0.2));
 return {score,attendanceRate,taskCompletionRate,crewCloseoutRate,incidentClosureRate,budgetUtilization,taskTerminalCount:taskTerminal,taskCount:input.tasks.length,crewTerminalCount:crewTerminal,crewCount:input.crew.length,incidentsClosed,incidentCount:input.incidents.length,registered:input.registered,checkedIn:input.checkedIn,expectedAttendance:input.expectedAttendance,committedSpend:input.committed,paidSpend:input.paid,remainingBudget:input.budget>0?input.budget-input.committed:null,methodology:"Deterministic operational indicator: tasks 35%, crew close-out 20%, incident closure 25%, attendance vs expected 20%. Attendance is capped at 100% for scoring. Missing budget is reported as null and does not affect score."};
}
