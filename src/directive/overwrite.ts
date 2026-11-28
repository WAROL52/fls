import type { Ctx, Done, Op } from "../types.ts";
import { runPut } from "./shared.ts";

export const runOverwrite: (ctx: Ctx, op: Op) => Done = runPut("overwrite");
