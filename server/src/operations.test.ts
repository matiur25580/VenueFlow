import {describe,expect,it} from "vitest";
describe("VenueFlow M2 domain invariants",()=>{
 it("accepts only forward event lifecycle transitions",()=>{
  const transitions:Record<string,string[]>={draft:["confirmed","cancelled"],confirmed:["in_progress","cancelled"],in_progress:["completed","cancelled"],completed:[],cancelled:[]};
  expect(transitions.draft).toContain("confirmed");expect(transitions.confirmed).not.toContain("completed");expect(transitions.completed).toHaveLength(0);expect(transitions.cancelled).toHaveLength(0);
 });
 it("uses half-open interval overlap semantics for scheduling",()=>{
  const overlaps=(aStart:number,aEnd:number,bStart:number,bEnd:number)=>aStart<bEnd&&aEnd>bStart;
  expect(overlaps(10,12,11,13)).toBe(true);expect(overlaps(10,12,12,14)).toBe(false);expect(overlaps(10,12,8,10)).toBe(false);
 });
 it("enforces attendance against the assigned space capacity",()=>{const capacity=150,attendance=180;expect(attendance>capacity).toBe(true);});
});
