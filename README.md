# Azure DevOps Pipeline for AWS Amplify Gen 2

A reference pattern for building and deploying AWS Amplify Gen 2 projects using Azure DevOps pipelines. This repo demonstrates how to set up CI/CD for an Amplify Gen 2 monorepo with multiple frontend deployment strategies and environment-based branching.

## The Pattern

The core of this project is the Azure DevOps pipeline configuration in `.azuredevops/`. It provides:

- **Amplify Gen 2 backend deployment** — deploys auth, data, and other Amplify resources via the Amplify CLI
- **Multiple frontend deployment strategies** — choose per-run how to deploy your frontend:
    - React SSG → S3 + CloudFront
    - Next.js → SST (Serverless Stack)
    - Next.js → OpenNext + CDK
    - Next.js → Docker + ECS
- **Branch-based environment mapping** — `dev`, `staging`, and `prod` branches deploy to their respective AWS accounts
- **Turbo-powered monorepo builds** with caching and parallel task execution

### Pipeline Stages

```
Build & Test → Deploy Amplify Backend → Deploy Frontend
```

Each stage is configurable via pipeline parameters:

| Parameter         | Options                                                                                          | Default               |
| ----------------- | ------------------------------------------------------------------------------------------------ | --------------------- |
| Frontend Strategy | `react-s3-cloudfront`, `nextjs-sst`, `nextjs-opennext-cdk`, `nextjs-docker-ecs`, `skip-frontend` | `react-s3-cloudfront` |
| Deploy Backend    | `true` / `false`                                                                                 | `true`                |
| Run Tests         | `true` / `false`                                                                                 | `true`                |

### Pipeline File Structure

```
.azuredevops/
├── azure-pipelines.yml           # Main pipeline definition
├── variables/                    # Per-environment variables
│   ├── dev.yml
│   ├── staging.yml
│   └── prod.yml
└── templates/
    ├── build/                    # Build, test, and artifact templates
    ├── backend/                  # Amplify deploy + outputs generation
    └── frontend/                 # One template per deployment strategy
```

See [`.azuredevops/README.md`](.azuredevops/README.md) for full pipeline setup instructions, prerequisites, and configuration details.

## Demo Workspace

The monorepo includes demo applications and shared packages to exercise the pipeline. These serve as example workloads — replace them with your own apps when adopting the pattern.

```
├── apps/
│   ├── react-app/        # Demo React SPA (Vite) — represents an SSG frontend
│   └── next-app/         # Demo Next.js app — represents an SSR frontend
├── packages/
│   ├── backend/          # Amplify Gen 2 backend (auth + data resources)
│   ├── ui/               # Shared React component library
│   ├── config-eslint/    # Shared ESLint configs
│   ├── config-typescript/# Shared TypeScript configs
│   └── jest-presets/     # Shared Jest presets
```

## Getting Started

### Prerequisites

- Node.js >= 20
- Yarn 4.12.0 (via Corepack)
- AWS account(s) configured for your target environments
- Azure DevOps project with AWS service connections (see [pipeline docs](.azuredevops/README.md))

### Local Development

```sh
yarn install        # Install dependencies
yarn dev            # Run demo apps in dev mode
yarn build          # Build all apps and packages
yarn lint           # Lint all packages
yarn test           # Run tests
yarn check-types    # Type-check all packages
```

## Adopting This Pattern

1. Fork or copy this repo
2. Replace the demo apps in `apps/` with your own frontends
3. Update `packages/backend/amplify/` with your Amplify Gen 2 resource definitions
4. Configure your Azure DevOps service connections and environment variables per [`.azuredevops/README.md`](.azuredevops/README.md)
5. Push to `dev`, `staging`, or `prod` to trigger deployments

## Resources

- [AWS Amplify Gen 2 Docs](https://docs.amplify.aws/)
- [Azure DevOps Pipelines](https://docs.microsoft.com/azure/devops/pipelines/)
- [Turborepo](https://turborepo.dev/)
- [SST](https://docs.sst.dev/) · [OpenNext](https://open-next.js.org/) · [AWS CDK](https://docs.aws.amazon.com/cdk/)
