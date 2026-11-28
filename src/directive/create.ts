import type { Ctx, Done, Op } from "../types.ts";
import { runPut } from "./shared.ts";

export const runCreate: (ctx: Ctx, op: Op) => Done = runPut("create");
