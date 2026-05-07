"use client";

import { Amplify } from "aws-amplify";
import { useEffect } from "react";
import outputs from "@repo/backend/amplify_outputs.json";

/**
 * Client-side Amplify bootstrap.
 *
 * Configures Amplify once on mount so components rendered in the
 * browser (e.g. generateClient<Schema>() calls) pick up the right
 * endpoint + auth config. `ssr: true` keeps the config in sync
 * with cookies set by the server runner.
 */
export function AmplifyProvider({ children }: { children: React.ReactNode }) {
	useEffect(() => {
		Amplify.configure(outputs, { ssr: true });
	}, []);

	return <>{children}</>;
}
