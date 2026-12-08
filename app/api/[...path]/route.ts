import { getWorkerBindings } from "../../../lib/database/cloudflare";
import api from "../../../src/worker";

export const dynamic = "force-dynamic";
async function handle(request: Request): Promise<Response> {
  return api.fetch(request, await getWorkerBindings());
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
