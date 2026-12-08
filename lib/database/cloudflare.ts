import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Env } from "../../src/worker";

export async function getWorkerBindings(): Promise<Env> {
  return (await getCloudflareContext({ async: true })).env as unknown as Env;
}
