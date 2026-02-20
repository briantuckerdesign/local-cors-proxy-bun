#!/usr/bin/env bun
import { parseArgs } from "util";
import { createProxy } from "./proxy";

const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    port: { type: "string", short: "p" },
    origin: { type: "string", short: "o" },
    credentials: { type: "boolean", short: "c" },
  },
});

createProxy({
  port: values.port ? parseInt(values.port, 10) : undefined,
  origin: values.origin,
  credentials: values.credentials,
});
