/// <reference path="./.sst/platform/config.d.ts" />

/**
 * SST configuration for the Next.js frontend.
 *
 * Deploys the app to AWS via CloudFront + Lambda (SSR) + S3 (static assets).
 * Custom domains are not wired up here; access the app via the CloudFront URL
 * emitted at the end of `yarn deploy`. If you need a custom domain later,
 * provision the ACM cert separately and add a `domain` block to the transform.
 *
 * Usage (from apps/next-app/):
 *   yarn deploy --stage dev
 *   yarn deploy --stage staging
 *   yarn deploy --stage prod
 */

export default $config({
	app(input) {
		return {
			name: "amplify-gen2-nextjs",
			removal: input?.stage === "prod" ? "retain" : "remove",
			home: "aws",
		};
	},
	async run() {
		// Secret bound to the SSR Lambda. Must be set per stage:
		//   npx sst secret set RevalidateSecret <value> --stage dev
		// Deploy will fail if unset — this is intentional to prevent
		// accidentally running with a weak or missing secret.
		const revalidateSecret = new sst.Secret("RevalidateSecret");

		new sst.aws.Nextjs("NextApp", {
			path: ".",
			imageOptimization: {
				// Use prebuilt sharp binaries so the deploy agent does not
				// need a C/C++ toolchain to recompile native bindings.
				staticEtag: true,
			},
			environment: {
				REVALIDATE_SECRET: revalidateSecret.value,
			},
			transform: {
				cdn: (args) => {
					// Disable CloudFront caching (auth tokens should not be cached)
					args.defaultCacheBehavior = {
						...args.defaultCacheBehavior,
						cachePolicyId: "4135ea2d-6df8-44a3-9df3-4b5a84be39ad", // CachingDisabled
					};
				},
			},
		});
	},
});
