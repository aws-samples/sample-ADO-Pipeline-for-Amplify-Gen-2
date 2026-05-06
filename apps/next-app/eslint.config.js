import { config } from "@repo/eslint-config/next";

/** @type {import("eslint").Linter.Config} */
export default [
	...config,
	{
		// SST generates `.sst/platform/config.d.ts` and expects a triple-slash
		// reference in sst.config.ts so the $config / sst.aws.* globals resolve.
		// Importing a `.d.ts` file does not produce equivalent behaviour, so
		// scope the rule disable to this single file.
		files: ["sst.config.ts"],
		rules: {
			"@typescript-eslint/triple-slash-reference": "off",
		},
	},
];
