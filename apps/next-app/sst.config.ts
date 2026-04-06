/// <reference path="./.sst/platform/config.d.ts" />

/**
 * SST configuration for the Next.js frontend.
 *
 * Deploys the app to AWS via CloudFront + Lambda (SSR) + S3 (static assets).
 * The pipeline exports CERTIFICATE_ARN at deploy time so the custom domain
 * and ACM cert are wired up automatically when present.
 *
 * Usage (from apps/next-app/):
 *   yarn deploy --stage dev
 *   yarn deploy --stage staging
 *   yarn deploy --stage prod
 */

const domainMap: Record<string, string> = {
	dev: "dev-portal.domain.com",
	staging: "stg-portal.domain.com",
	prod: "portal.domain.com",
};

export default $config({
	app(input) {
		return {
			name: "amplify-gen2-nextjs",
			removal: input?.stage === "prod" ? "retain" : "remove",
			home: "aws",
		};
	},
	async run() {
		const stage = $app.stage;
		const domainName = domainMap[stage];
		const certArn = process.env.CERTIFICATE_ARN;

		new sst.aws.Nextjs("NextApp", {
			path: ".",
			transform: {
				cdn: (args) => {
					// Attach custom domain + ACM cert when both are available
					if (domainName && certArn) {
						args.domain = {
							name: domainName,
							cert: certArn,
							dns: false, // DNS is managed externally — create a CNAME after first deploy
						};
					}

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
