import type { Ctx, Done, Op } from "../types.ts";
import { runPut } from "./shared.ts";

export const runWrite: (ctx: Ctx, op: Op) => Done = runPut("write");
