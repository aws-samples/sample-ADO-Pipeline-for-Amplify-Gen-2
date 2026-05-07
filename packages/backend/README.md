# Backend — Amplify Gen 2

Shared backend package providing authentication and a GraphQL data API via AWS Amplify Gen 2. Deployed to AWS as a set of CloudFormation stacks managed by `ampx pipeline-deploy` in CI.

## What's provisioned

| Resource                  | Service         | Description                                                  |
| ------------------------- | --------------- | ------------------------------------------------------------ |
| User pool + identity pool | Amazon Cognito  | Email-based sign-up/sign-in + guest (unauthenticated) access |
| GraphQL API               | AWS AppSync     | Auto-generated CRUD for the data schema                      |
| Todo table                | Amazon DynamoDB | Single-table backing the `Todo` model                        |

## Project structure

```
packages/backend/
├── amplify/
│   ├── backend.ts          # Root backend definition (wires auth + data)
│   ├── auth/
│   │   └── resource.ts     # Cognito auth config (email login)
│   └── data/
│       └── resource.ts     # Data schema (Todo model) + auth rules
├── package.json            # @repo/backend — exports Schema type + outputs
├── tsconfig.json
└── amplify_outputs.json    # Generated at deploy time (gitignored)
```

## Data schema

Defined in `amplify/data/resource.ts`:

```typescript
const schema = a.schema({
	Todo: a
		.model({
			content: a.string(),
		})
		.authorization((allow) => [allow.guest()]),
});
```

- **Model**: `Todo` with a `content` string field.
- **Auth**: Guest access (identity pool unauthenticated role) — any visitor can create, read, update, and delete.
- **Default auth mode**: `identityPool`.

## Package exports

The `package.json` exposes two exports consumed by frontend apps:

| Export path                          | Resolves to                  | Purpose                                       |
| ------------------------------------ | ---------------------------- | --------------------------------------------- |
| `@repo/backend/data/schema`          | `./amplify/data/resource.ts` | Typed `Schema` for `generateClient<Schema>()` |
| `@repo/backend/amplify_outputs.json` | `./amplify_outputs.json`     | Runtime config (endpoints, auth, region)      |

Frontend apps import these directly:

```typescript
import type { Schema } from "@repo/backend/data/schema";
import outputs from "@repo/backend/amplify_outputs.json";
```

## Local development

Start a cloud sandbox that provisions real AWS resources scoped to your developer identity:

```bash
cd packages/backend
npx ampx sandbox
```

This:

1. Deploys a personal sandbox stack to your default AWS account/region.
2. Generates `amplify_outputs.json` in this directory.
3. Watches for file changes and hot-swaps resources.

Frontend apps (`next-app`, `react-app`) import the outputs file, so they connect to your sandbox automatically during `yarn dev`.

To tear down the sandbox:

```bash
npx ampx sandbox delete
```

## CI/CD deployment

The Azure DevOps pipeline deploys the backend via:

```bash
npx ampx pipeline-deploy \
  --app-id <AMPLIFY_APP_ID> \
  --branch <ENVIRONMENT_NAME> \
  --outputs-format json \
  --outputs-out-dir .
```

This runs from `packages/backend/` (the pipeline `cd`s into this directory). The generated `amplify_outputs.json` is published as a pipeline artifact and consumed by the frontend deployment stages.

See [`.azuredevops/templates/backend/amplify-deploy.yml`](../../.azuredevops/templates/backend/amplify-deploy.yml) for the full template.

## Adding resources

### New data model

Edit `amplify/data/resource.ts`:

```typescript
const schema = a.schema({
	Todo: a
		.model({ content: a.string() })
		.authorization((allow) => [allow.guest()]),

	// Add a new model
	Post: a
		.model({
			title: a.string().required(),
			body: a.string(),
			published: a.boolean().default(false),
		})
		.authorization((allow) => [allow.authenticated()]),
});
```

### New auth provider

Edit `amplify/auth/resource.ts`:

```typescript
export const auth = defineAuth({
	loginWith: {
		email: true,
		// Add social providers
		externalProviders: {
			google: { clientId: "...", clientSecret: "..." },
		},
	},
});
```

### Functions, storage, etc.

Add new resource files under `amplify/` and wire them into `amplify/backend.ts`:

```typescript
import { defineBackend } from "@aws-amplify/backend";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { storage } from "./storage/resource";

defineBackend({ auth, data, storage });
```

See the [Amplify Gen 2 docs](https://docs.amplify.aws/react/build-a-backend/) for the full resource catalog.

## Cleanup

```bash
# Remove the deployed backend for an environment
./scripts/cleanup.sh dev backend --force
```

Or delete just the sandbox:

```bash
cd packages/backend
npx ampx sandbox delete
```
