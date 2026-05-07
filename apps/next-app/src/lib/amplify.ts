import { createServerRunner } from "@aws-amplify/adapter-nextjs";
import { generateServerClientUsingCookies } from "@aws-amplify/adapter-nextjs/data";
import { cookies } from "next/headers";
import type { Schema } from "@repo/backend/data/schema";

// The pipeline drops amplify_outputs.json at packages/backend/
// (see .azuredevops/templates/frontend/nextjs-sst.yml "Place
// amplify_outputs.json"). Re-exported from the backend package
// so the import path stays stable across apps.
import outputs from "@repo/backend/amplify_outputs.json";

/**
 * Server-side Amplify runner.
 *
 * `runWithAmplifyServerContext` scopes Amplify state to a single
 * request, reading Cognito tokens (if any) from the Next.js cookie
 * store and tearing the context down when the request completes.
 */
export const { runWithAmplifyServerContext } = createServerRunner({
	config: outputs,
});

/**
 * Typed Data client for use in server components / route handlers.
 * Reads auth cookies from the incoming request automatically.
 *
 * Example:
 *   const { data } = await serverDataClient.models.Todo.list();
 */
export const serverDataClient = generateServerClientUsingCookies<Schema>({
	config: outputs,
	cookies,
});

// Also re-export the raw outputs so the client-side provider can
// pass them into Amplify.configure without duplicating the import
// path in every caller.
export { outputs };
