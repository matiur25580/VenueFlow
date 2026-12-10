import {describe,expect,it} from "vitest";
import {parseEnv} from "./env.js";

const validSecret="a".repeat(64);

describe("production JWT secret configuration",()=>{
 it("keeps the development-only fallback outside production",()=>{
  expect(parseEnv({NODE_ENV:"development"}).JWT_SECRET).toBe("venueflow-development-secret-change-me");
  expect(parseEnv({NODE_ENV:"test"}).JWT_SECRET).toBe("venueflow-development-secret-change-me");
 });
 it("rejects a missing production secret instead of applying the development fallback",()=>{
  expect(()=>parseEnv({NODE_ENV:"production"})).toThrow(/JWT_SECRET/);
 });
 it("rejects the known development fallback in production",()=>{
  expect(()=>parseEnv({NODE_ENV:"production",JWT_SECRET:"venueflow-development-secret-change-me"})).toThrow(/JWT_SECRET/);
 });
 it.each([
  "replace-this-production-secret-with-a-real-random-value",
  "change-me-this-is-only-a-placeholder-secret-value",
  "example-production-jwt-secret-that-is-not-random"
 ])("rejects placeholder secrets in production",secret=>{
  expect(()=>parseEnv({NODE_ENV:"production",JWT_SECRET:secret})).toThrow(/JWT_SECRET/);
 });
 it("accepts an explicitly configured high-entropy production secret",()=>{
  expect(parseEnv({NODE_ENV:"production",JWT_SECRET:validSecret}).JWT_SECRET).toBe(validSecret);
 });
 it("still enforces the minimum secret length in production",()=>{
  expect(()=>parseEnv({NODE_ENV:"production",JWT_SECRET:"too-short"})).toThrow();
 });
});
