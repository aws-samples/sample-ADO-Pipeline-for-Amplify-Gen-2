# Azure DevOps Pipeline — AWS Amplify Gen 2 Full-Stack Deployment

CI/CD pipeline for a Yarn workspaces monorepo with an AWS Amplify Gen 2 backend and two frontend deployment strategies (React SPA on Amazon S3 + Amazon CloudFront, Next.js on SST Ion).

## Architecture

```
Monorepo:
├── apps/
│   ├── react-app/          # React SPA (Vite)
│   └── next-app/           # Next.js (SSG + SSR + ISR + API routes)
├── packages/
│   ├── backend/            # Amplify Gen 2 backend (auth + data)
│   ├── ui/                 # Shared UI component library
│   ├── config-eslint/      # Shared ESLint config
│   └── config-typescript/  # Shared TS config
├── policies/               # Scoped IAM policy documents
├── scripts/                # Cleanup and utility scripts
└── .azuredevops/           # Pipeline configuration
```

### Pipeline flow

```
┌──────────────────────────────────┐
│ CI Stage                         │
│  checkout → install → ampx deploy│
│  → publish amplify_outputs.json  │
└──────────────┬───────────────────┘
               │ artifact
               ▼
┌──────────────────────────────────┐
│ CD Stage                         │
│  lint + types + tests            │
│  → frontend deploy (strategy)    │
└──────────────────────────────────┘
```

- **CI Stage**: Installs dependencies, deploys the Amplify Gen 2 backend via `ampx pipeline-deploy`, and publishes `amplify_outputs.json` as a pipeline artifact.
- **CD Stage**: Depends on CI. Runs lint, type-check, and unit tests, then deploys the frontend using the selected strategy.

## Prerequisites

### Azure DevOps

1. **Service connections** — one per environment, named `AWS-dev`, `AWS-staging`, `AWS-prod`. Each uses OIDC federation to assume a role in the target AWS account.

2. **Environments** — create `dev`, `staging`, `prod` in Azure DevOps (used by the `react-s3-cloudfront` deployment job for approval gates).

3. **Pipeline variables** (set in the Azure DevOps library or as pipeline variables):

    | Variable                 | Example     | Used by       |
    | ------------------------ | ----------- | ------------- |
    | `NEXT_PUBLIC_AWS_REGION` | `us-east-1` | Next.js build |

### AWS account setup

Run these once per target account with admin credentials:

```bash
# 1. CDK bootstrap (required for Amplify backend)
npx cdk bootstrap aws://<ACCOUNT_ID>/us-east-1

# 2. SST bootstrap (happens automatically on first `sst deploy`)
#    Verify with:
aws ssm get-parameter --name /sst/bootstrap --region us-east-1

# 3. Attach IAM policies to the pipeline role
#    See policies/README.md for instructions.
```

### IAM policies

Scoped policy documents live in `policies/`. See [`policies/README.md`](../policies/README.md) for placeholder descriptions and `aws iam` commands to apply them.

| Policy                        | Purpose                                                               |
| ----------------------------- | --------------------------------------------------------------------- |
| `frontend-deploy-policy.json` | React S3 + CloudFront (OAC) stack                                     |
| `sst-deploy-policy.json`      | Next.js SST Ion deploy (Lambda, CloudFront, DynamoDB, SQS, ECR, etc.) |

The Amplify backend deploy uses CDK's own execution roles created during bootstrap — the pipeline role only needs `ssm:GetParameter` on `/cdk-bootstrap/*` and `sts:AssumeRole` on `cdk-*` roles.

## Pipeline parameters

| Parameter                    | Values                                               | Default               |
| ---------------------------- | ---------------------------------------------------- | --------------------- |
| `frontendDeploymentStrategy` | `react-s3-cloudfront`, `nextjs-sst`, `skip-frontend` | `react-s3-cloudfront` |
| `runTests`                   | `true` / `false`                                     | `true`                |

## Branch → environment mapping

| Branch    | Environment | Variables file          |
| --------- | ----------- | ----------------------- |
| `dev`     | dev         | `variables/dev.yml`     |
| `staging` | staging     | `variables/staging.yml` |
| `prod`    | prod        | `variables/prod.yml`    |
| `main`    | dev         | `variables/dev.yml`     |

## File structure

```
.azuredevops/
├── azure-pipelines.yml           # Main pipeline definition
├── README.md                     # This file
├── variables/
│   ├── dev.yml                   # Dev environment variables
│   ├── staging.yml               # Staging environment variables
│   └── prod.yml                  # Production environment variables
└── templates/
    ├── build/
    │   ├── setup-build.yml       # Node.js + Yarn install + caching
    │   └── run-tests.yml         # Lint, type-check, unit tests
    ├── backend/
    │   └── amplify-deploy.yml    # ampx pipeline-deploy + publish artifact
    └── frontend/
        ├── react-s3-cloudfront.yml   # Private S3 + CloudFront (OAC) via CFN
        └── nextjs-sst.yml            # Next.js SSR via SST Ion
```

## Frontend deployment strategies

### React → S3 + CloudFront (OAC)

Deploys the Vite-built React SPA to a private S3 bucket fronted by CloudFront with Origin Access Control. Infrastructure is managed by an inline CloudFormation template deployed via `aws cloudformation deploy`.

Key characteristics:

- Bucket stays private (Block Public Access enabled).
- CloudFront reads via OAC; bucket policy trusts only the distribution.
- Managed `SecurityHeadersPolicy` adds HSTS, X-Content-Type-Options, etc.
- Versioning + lifecycle rules for cost control.
- SPA fallback: 403/404 → `/index.html`.

### Next.js → SST Ion

Deploys the full Next.js app (SSG + SSR + ISR + API routes + image optimization) via SST Ion. SST provisions:

- S3 (static assets + ISR cache)
- CloudFront (CDN)
- Lambda (SSR server function + image optimization + warmer)
- DynamoDB (ISR revalidation table)
- SQS (revalidation event queue)
- CloudFront KeyValueStore (routing table)
- ECR (container image for the server function)

## Environment variables

Each `variables/<env>.yml` file defines:

| Variable                   | Description                                                 |
| -------------------------- | ----------------------------------------------------------- |
| `environmentName`          | `dev` / `staging` / `prod`                                  |
| `awsAccountId`             | Target AWS account ID                                       |
| `amplifyAppName`           | Amplify app name                                            |
| `s3BucketName`             | S3 bucket for React frontend                                |
| `cloudFrontDistributionId` | (Legacy, unused — distribution is now managed by CFN stack) |
| `ecsClusterName`           | (Unused — ECS strategy removed)                             |
| `ecsServiceName`           | (Unused — ECS strategy removed)                             |
| `cdkStackName`             | (Unused — OpenNext strategy removed)                        |
| `sstAppName`               | SST app name                                                |
| `sstDomainName`            | Custom domain (empty = use CloudFront default)              |

## Cleanup

A unified cleanup script at `scripts/cleanup.sh` tears down all deployed resources:

```bash
# Preview (dry-run, no changes)
./scripts/cleanup.sh dev all

# Delete specific targets
./scripts/cleanup.sh dev backend --force
./scripts/cleanup.sh dev react --force
./scripts/cleanup.sh dev nextjs-sst --force
```

See the script header for full usage and prerequisites.

## Troubleshooting

| Symptom                                          | Cause                                                     | Fix                                                                            |
| ------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `FileConventionError: Amplify Backend not found` | `ampx` running from wrong directory                       | The template `cd`s into `packages/backend/` — verify the path exists           |
| `BootstrapDetectionError` / SSM `AccessDenied`   | CDK not bootstrapped or role lacks SSM read               | Run `cdk bootstrap` + attach CDK policy                                        |
| `esbuild` bundle failure                         | `esbuild` not in root workspace                           | `esbuild` should be in root `package.json`                            |
| `sharp` / `node-gyp` failure during SST deploy   | OpenNext image-optimization bundler needs native binaries | `imageOptimization.staticEtag: true` in `sst.config.ts` uses prebuilt binaries |
| `Artifact not found` in CD stage                 | CI stage didn't publish the artifact                      | The backend deploys in every pipeline run; check CI stage logs              |
| CloudFront `AccessDenied` (XML error page)       | Objects missing from S3 bucket                            | Check `aws s3 ls` — likely an `s3 sync` filter-order bug                |

## Resources

- [AWS Amplify Gen 2 docs](https://docs.amplify.aws/)
- [SST Ion docs](https://sst.dev/docs)
- [Azure DevOps YAML schema](https://docs.microsoft.com/azure/devops/pipelines/yaml-schema)
- [CloudFront Origin Access Control](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)
