import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { InfluxDB } from "@influxdata/influxdb-client";
import { jwtVerify } from "jose";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const influxUrl = process.env.INFLUXDB_URL || "https://us-east-1-1.aws.cloud2.influxdata.com";
const influxToken = process.env.INFLUXDB_TOKEN || "";
const influxOrg = process.env.INFLUXDB_ORG || "";
const influxBucket = process.env.INFLUXDB_BUCKET || "glucose_data";

const influxDB = new InfluxDB({ url: influxUrl, token: influxToken });
const queryApi = influxDB.getQueryApi(influxOrg);

const putBodySchema = z.object({
  newTimestamp: z.string().datetime(),
  reason: z.string().min(1).max(500),
  confidence: z.number().min(0).max(1)
});

const paramsSchema = z.object({
  mealId: z.string().uuid()
});

interface GlucoseReading {
  time: Date;