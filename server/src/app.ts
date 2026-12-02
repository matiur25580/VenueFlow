import cors from "cors";
import express from "express";
import helmet from "helmet";
import {env} from "./config/env.js";
import {healthRouter} from "./routes/health.js";
import {operationsRouter} from "./routes/operations.js";
import {vendorOperationsRouter} from "./routes/vendors.js";
import {eventDeliveryRouter} from "./routes/delivery.js";
import {financeAccessRouter} from "./routes/financeAccess.js";
import {venueAssetPerformanceRouter} from "./routes/venueAssetPerformance.js";
export const app=express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({origin:env.CLIENT_ORIGIN,credentials:true}));
app.use(express.json({limit:"1mb"}));
app.get("/api/v1",(_request,response)=>response.json({name:"VenueFlow API",version:"v1"}));
app.use("/api/v1/health",healthRouter);
app.use("/api/v1",operationsRouter);
app.use("/api/v1",vendorOperationsRouter);
app.use("/api/v1",eventDeliveryRouter);
app.use("/api/v1",financeAccessRouter);
app.use("/api/v1",venueAssetPerformanceRouter);
app.use((_request,response)=>response.status(404).json({error:{code:"NOT_FOUND",message:"Route not found"}}));
app.use((error:unknown,_request:express.Request,response:express.Response,_next:express.NextFunction)=>{
 if(error&&typeof error==="object"&&"code" in error&&error.code===11000){response.status(409).json({error:{code:"DUPLICATE_RESOURCE",message:"A record with this identifier already exists"}});return;}
 console.error("Unhandled API error",error);
 response.status(500).json({error:{code:"INTERNAL_ERROR",message:"An unexpected error occurred"}});
});
