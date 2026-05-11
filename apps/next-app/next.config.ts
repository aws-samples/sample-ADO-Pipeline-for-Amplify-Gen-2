import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
	typescript: {
		ignoreBuildErrors: false,
	},
	// Monorepo: include the workspace root when tracing so the
	// standalone build carries packages/backend/amplify_outputs.json.
	outputFileTracingRoot: join(__dirname, "../../"),
	// Amplify's Schema type is declared in the backend package as
	// a `.ts` file; transpile it through Next so Turbopack/webpack
	// can resolve it from the frontend.
	transpilePackages: ["@repo/backend"],
};

export default nextConfig;
