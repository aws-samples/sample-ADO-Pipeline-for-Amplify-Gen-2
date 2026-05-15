# Azure DevOps Pipeline for AWS Amplify Gen 2

A reference pattern for deploying full-stack AWS Amplify Gen 2 applications from Azure DevOps. The monorepo includes an Amplify backend (Amazon Cognito auth + AWS AppSync data), a React SPA, and a Next.js app with SSG/SSR/ISR/API routes — deployed via two production-ready frontend strategies.

## Architecture

![ADO Pipeline for Amplify Gen 2 Architecture](ARCHITECTURE.png)

### Pipeline flow

```
┌──────────────────────────────────────────────────────────────────┐
│                        Azure DevOps Pipeline                     │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  CI Stage                          CD Stage                      │
│  ┌────────────────────┐            ┌────────────────────────────┐│
│  │ yarn install       │            │ lint + types + tests       ││
│  │ampx pipeline-deploy│──artifact──│ frontend deploy (strategy) ││
│  │ publish outputs    │            │                            ││
│  └────────────────────┘            └────────────────────────────┘│
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                           AWS Account                            │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Amplify Backend              React Frontend     Next.js Frontend│
│  ┌──────────────────┐         ┌──────────────┐  ┌──────────────┐ │
│  │ Cognito (auth)   │         │ Amazon S3    │  │ Lambda (SSR) │ │
│  │ AppSync (API)    │         │ CloudFront   │  │ CloudFront   │ │
│  │ DynamoDB (data)  │         │ OAC          │  │ DynamoDB     │ │
│  └──────────────────┘         └──────────────┘  │ SQS / ECR    │ │
│                                                 └──────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

## Monorepo structure

```
├── apps/
│   ├── react-app/              # React SPA (Vite) → S3 + CloudFront
│   └── next-app/               # Next.js (SSG + SSR + ISR + API) → SST Ion
├── packages/
│   ├── backend/                # Amplify Gen 2 backend (auth + data)
│   ├── ui/                     # Shared React component library
│   ├── config-eslint/          # Shared ESLint configs
│   ├── config-typescript/      # Shared TypeScript configs
│   └── jest-presets/           # Shared Jest presets
├── .azuredevops/               # Pipeline definition + templates
├── policies/                   # Scoped IAM policy documents
├── scripts/                    # Cleanup and utility scripts
├── turbo.json                  # Turborepo task config
└── package.json                # Workspace root
```

## Frontend deployment strategies

| Strategy              | App              | Infrastructure                                       | Use case                                                   |
| --------------------- | ---------------- | ---------------------------------------------------- | ---------------------------------------------------------- |
| `react-s3-cloudfront` | `apps/react-app` | Private Amazon S3 + Amazon CloudFront (OAC) via AWS CloudFormation | Static SPA, no server-side rendering                       |
| `nextjs-sst`          | `apps/next-app`  | SST Ion (AWS Lambda + Amazon CloudFront + Amazon DynamoDB + Amazon SQS + Amazon ECR) | Full Next.js with SSR, ISR, API routes, image optimization |

## Getting started

### Prerequisites

- Node.js ≥ 20
- Yarn 4.12.0 (enabled via Corepack)
- AWS account with CDK bootstrapped
- Azure DevOps project with AWS service connections

### Install and run locally

```bash
# Install all workspace dependencies
yarn install

# Start the Amplify sandbox backend
cd packages/backend
npx ampx sandbox

# In another terminal — start both frontends
yarn dev
```

- React app: `http://localhost:3001`
- Next.js app: `http://localhost:3002`

### Available scripts (from repo root)

| Script             | Description                        |
| ------------------ | ---------------------------------- |
| `yarn dev`         | Start all apps in dev mode         |
| `yarn build`       | Build all apps and packages        |
| `yarn lint`        | Lint all packages                  |
| `yarn test`        | Run tests                          |
| `yarn check-types` | TypeScript type-check all packages |

## Pipeline setup

### 1. Azure DevOps configuration

- Create service connections: `AWS-dev`, `AWS-staging`, `AWS-prod` (OIDC federation recommended).
- Create environments: `dev`, `staging`, `prod`.
- Set pipeline variable `NEXT_PUBLIC_AWS_REGION` (e.g. `us-east-1`).

### 2. AWS account setup (one-time, admin credentials)

```bash
# CDK bootstrap
npx cdk bootstrap aws://<ACCOUNT_ID>/us-east-1

# Attach policies to the pipeline role
aws iam attach-role-policy \
  --role-name <PIPELINE_ROLE_NAME> \
  --policy-arn arn:aws:iam::aws:policy/AdministratorAccess-Amplify

aws iam create-policy --policy-name ReactFrontendDeploy \
  --policy-document file://policies/frontend-deploy-policy.json
aws iam attach-role-policy --role-name <PIPELINE_ROLE_NAME> \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/ReactFrontendDeploy

aws iam create-policy --policy-name SstNextjsDeploy \
  --policy-document file://policies/sst-deploy-policy.json
aws iam attach-role-policy --role-name <PIPELINE_ROLE_NAME> \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/SstNextjsDeploy
```

See [`policies/README.md`](policies/README.md) for placeholder descriptions and update instructions.

### 3. Branch → environment mapping

| Branch    | Environment | Variables                            |
| --------- | ----------- | ------------------------------------ |
| `dev`     | dev         | `.azuredevops/variables/dev.yml`     |
| `staging` | staging     | `.azuredevops/variables/staging.yml` |
| `prod`    | prod        | `.azuredevops/variables/prod.yml`    |
| `main`    | dev         | `.azuredevops/variables/dev.yml`     |

### 4. Pipeline parameters

| Parameter                    | Values                                               | Default               |
| ---------------------------- | ---------------------------------------------------- | --------------------- |
| `frontendDeploymentStrategy` | `react-s3-cloudfront`, `nextjs-sst`, `skip-frontend` | `react-s3-cloudfront` |
| `runTests`                   | `true` / `false`                                     | `true`                |

## Cleanup


A unified script tears down all deployed resources:

```bash
# Preview (dry-run)
./scripts/cleanup.sh dev all

# Delete
./scripts/cleanup.sh dev all --force
./scripts/cleanup.sh dev backend --force
./scripts/cleanup.sh dev react --force
./scripts/cleanup.sh dev nextjs-sst --force
```

See [`scripts/README.md`](scripts/README.md) for full documentation.

## Documentation index

| Path                                                       | Description                                         |
| ---------------------------------------------------------- | --------------------------------------------------- |
| [`.azuredevops/README.md`](.azuredevops/README.md)         | Pipeline architecture, templates, troubleshooting   |
| [`apps/react-app/README.md`](apps/react-app/README.md)     | React SPA setup and deployment                      |
| [`apps/next-app/README.md`](apps/next-app/README.md)       | Next.js app routes, Amplify integration, SST config |
| [`packages/backend/README.md`](packages/backend/README.md) | Amplify backend schema, exports, local dev          |
| [`policies/README.md`](policies/README.md)                 | IAM policies, placeholders, apply instructions      |
| [`scripts/README.md`](scripts/README.md)                   | Cleanup script usage and safety features            |

## Adopting this pattern

1. Fork or copy this repo.
2. Replace the demo apps in `apps/` with your own frontends.
3. Update `packages/backend/amplify/` with your data models and auth config.
4. Replace placeholder values in `policies/*.json` and `.azuredevops/variables/*.yml`.
5. Configure Azure DevOps service connections and environments.
6. Push to `dev` to trigger the first deployment.

## Production hardening

The pipeline deploys a secure baseline, but production environments should add the following:

### AWS WAF

Attach an AWS WAF WebACL to each CloudFront distribution to protect against common exploits (SQL injection, XSS, bot traffic). Use the AWS Managed Rules core rule set as a starting point:

```bash
# Create a WebACL and associate it with the distribution
aws wafv2 create-web-acl \
  --name "<app>-<env>-waf" \
  --scope CLOUDFRONT \
  --region us-east-1 \
  --default-action Allow={} \
  --rules file://waf-rules.json \
  --visibility-config SampledRequestsEnabled=true,CloudWatchMetricsEnabled=true,MetricName=<app>-<env>
```

For the React strategy, add a `WebACLId` property to the CloudFront `DistributionConfig` in the CloudFormation template. For the SST strategy, use the `transform.cdn` hook in `sst.config.ts` to attach the WebACL ARN.

### Access logging

Enable logging to support incident investigation and compliance:

- **CloudFront standard logging**: Enable in the distribution settings, writing logs to a dedicated S3 bucket with a `logs/` prefix.
- **S3 server access logging**: Enable on the origin bucket, targeting a separate logging bucket (not the origin bucket itself to avoid recursive logging).

For the React strategy, add these to the CloudFormation template:

```yaml
# On the Distribution
Logging:
  Bucket: !GetAtt LogBucket.DomainName
  Prefix: cloudfront/

# On the OriginBucket
LoggingConfiguration:
  DestinationBucketName: !Ref LogBucket
  LogFilePrefix: s3-access/
```

### SST permissions boundary

The SST deploy policy requires a permissions boundary (`SstPermissionsBoundary`) to be created in each target account. This boundary should cap the privileges that SST-created Lambda execution roles can assume. A minimal boundary allows the actions Lambda functions need (DynamoDB, S3, SQS, CloudWatch Logs, SSM read) while denying IAM write and destructive infrastructure actions.

## Resources

- [AWS Amplify Gen 2](https://docs.amplify.aws/)
- [SST Ion](https://sst.dev/docs)
- [Turborepo](https://turborepo.dev/)
- [Azure DevOps Pipelines](https://docs.microsoft.com/azure/devops/pipelines/)
- [CloudFront Origin Access Control](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)
