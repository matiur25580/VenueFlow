import {afterAll,describe,expect,it} from "vitest";
import {createServer} from "node:http";
import {app} from "./app.js";
describe("VenueFlow API foundation",()=>{
 const server=createServer(app),address="http://127.0.0.1:4184";
 afterAll(()=>server.close());
 it("exposes a versioned health endpoint",async()=>{
  await new Promise<void>(resolve=>server.listen(4184,resolve));
  const response=await fetch(address+"/api/v1/health");
  expect(response.status).toBe(200);
  const body=await response.json() as {status:string;service:string};
  expect(body.status).toBe("ok");expect(body.service).toBe("venueflow-api");
 });
});
