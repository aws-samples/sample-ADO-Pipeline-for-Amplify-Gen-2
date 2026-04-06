# Azure DevOps Pipeline for Amplify Gen 2 Monorepo

This Azure DevOps pipeline provides comprehensive CI/CD for an Amplify Gen 2 monorepo with React and Next.js applications. The pipeline supports multiple deployment strategies and environments.

## 🏗️ Architecture Overview

```
Monorepo Structure:
├── apps/
│   ├── react-app/          # React SSG application
│   └── next-app/           # Next.js SSG/SSR application
├── packages/
│   ├── backend/            # Amplify Gen 2 backend
│   └── ui/                 # Shared UI components
└── .azuredevops/           # Pipeline configuration
```

### Pipeline Structure

The pipeline follows the CI/CD pattern from the customer engagement. Security scan and CI run in parallel, CD depends on CI:

```
┌─────────────────┐   ┌──────────────────────────────────┐
│ Security Scan   │   │ CI Stage                         │
│ (ASH - parallel)│   │  checkout → install → ampx deploy│
│ dependsOn: []   │   │  → publish amplify_outputs.json  │
└─────────────────┘   └──────────────┬───────────────────┘
                                     │ artifact
                                     ▼
                      ┌──────────────────────────────────┐
                      │ CD Stage                         │
                      │  unit tests → frontend deploy    │
                      │  (strategy-based)                │
                      └──────────────────────────────────┘
```

- **Security Scan**: ASH scan runs in parallel with CI (both `dependsOn: []`). Publishes JUnit results and security report artifacts.
- **CI Stage**: Single job — checkout → install packages → deploy Amplify backend via `ampx pipeline-deploy` → publish `amplify_outputs.json` as artifact.
- **CD Stage**: Depends on CI. Runs unit tests, then deploys the frontend using the selected strategy.

For the **Next.js (SST)** strategy, the CD stage follows the process defined in [DEPLOYMENT.md](DEPLOYMENT.md): download outputs → build UI + Next.js → fetch ACM certificate → `yarn deploy --stage <env>`.

## 🚀 Pipeline Features

- **CI/CD structure with parallel security scan**: SecurityScan ‖ CI → CD
- **Branch-based deployments**: `dev`, `staging`, `prod` branches → corresponding AWS accounts
- **Multiple frontend deployment options**:
    - React SSG → CloudFront + S3
    - Next.js → SST (Serverless Stack) — follows [DEPLOYMENT.md](DEPLOYMENT.md) process
    - Next.js → OpenNext + CDK
    - Next.js → Docker + ECS
- **Amplify Gen 2 backend deployment** via `ampx pipeline-deploy`
- **ASH security scanning** with JUnit reporting
- **Turbo-powered monorepo builds** with intelligent caching
- **Environment-specific configurations** and variables
- **Conditional deployments** based on pipeline parameters

## 📋 Prerequisites

### Azure DevOps Setup

1. **Service Connections**: Create AWS service connections for each environment
    - `AWS-dev`
    - `AWS-staging`
    - `AWS-prod`

2. **Variable Groups**: Create environment-specific variable groups with these variables:

    ```
    # For dev environment
    AWS_ACCOUNT_ID_DEV=123456789012
    CLOUDFRONT_DISTRIBUTION_ID_DEV=E1234567890123  # Optional

    # For staging environment
    AWS_ACCOUNT_ID_STAGING=123456789012
    CLOUDFRONT_DISTRIBUTION_ID_STAGING=E1234567890123  # Optional

    # For production environment
    AWS_ACCOUNT_ID_PROD=123456789012
    CLOUDFRONT_DISTRIBUTION_ID_PROD=E1234567890123  # Optional
    ```

3. **Environments**: Create deployment environments in Azure DevOps:
    - `dev`
    - `staging`
    - `prod`

### AWS Setup

1. **IAM Roles**: Ensure the following IAM roles exist in each AWS account:
    - `ecsTaskExecutionRole` (for ECS deployments)

2. **Permissions**: AWS service connections need permissions for:
    - Amplify (full access)
    - S3 (create buckets, upload objects)
    - CloudFront (create/update distributions)
    - ECS (create clusters, services, tasks)
    - ECR (create repositories, push images)
    - Lambda (for SST and CDK deployments)
    - CloudFormation (for CDK deployments)
    - IAM (for CDK role creation)

## 🛠️ Usage

### Pipeline Parameters

When running the pipeline, you can configure:

- **Frontend Deployment Strategy**:
    - `react-s3-cloudfront`: Deploy React app to S3 + CloudFront
    - `nextjs-sst`: Deploy Next.js with SST
    - `nextjs-opennext-cdk`: Deploy Next.js with OpenNext + CDK
    - `nextjs-docker-ecs`: Deploy Next.js with Docker + ECS
    - `skip-frontend`: Deploy backend only

- **Deploy Amplify Backend**: Enable/disable backend deployment
- **Run Tests**: Enable/disable test execution

### Branch Strategy

- **dev branch** → Deploys to dev environment
- **staging branch** → Deploys to staging environment
- **prod branch** → Deploys to production environment
- **main branch** → Deploys to dev environment (default)

### Manual Triggers

You can manually trigger the pipeline with custom parameters through the Azure DevOps UI.

## 📁 File Structure

```
.azuredevops/
├── azure-pipelines.yml           # Main pipeline — SecurityScan ‖ CI → CD
├── DEPLOYMENT.md                 # Detailed deployment process for Amplify + Next.js (SST)
├── variables/                    # Environment-specific variables
│   ├── dev.yml
│   ├── staging.yml
│   └── prod.yml
└── templates/
    ├── build/                    # Build and test templates
    │   ├── setup-build.yml       # Node.js setup, Yarn install, caching
    │   ├── run-tests.yml         # Lint, type-check, unit tests
    │   └── create-artifacts.yml  # Build all packages, publish artifacts
    ├── backend/
    │   └── amplify-deploy.yml    # Deploy Amplify backend + publish amplify_outputs.json
    └── frontend/                 # Frontend deployment templates (CD stage)
        ├── react-s3-cloudfront.yml   # React → S3 + CloudFront
        ├── nextjs-sst.yml            # Next.js → SST (follows DEPLOYMENT.md)
        ├── nextjs-opennext-cdk.yml   # Next.js → OpenNext + CDK
        └── nextjs-docker-ecs.yml     # Next.js → Docker + ECS
```

## 🔧 Configuration

### Environment Variables

Each environment file (`.azuredevops/variables/{env}.yml`) contains:

- `environmentName`: Environment identifier
- `awsAccountId`: Target AWS account ID
- `amplifyAppName`: Amplify application name
- `s3BucketName`: S3 bucket for static hosting (React strategy)
- `cloudFrontDistributionId`: CloudFront distribution ID (React strategy, optional)
- `ecsClusterName`: ECS cluster name (Docker strategy)
- `ecsServiceName`: ECS service name (Docker strategy)
- `cdkStackName`: CDK stack name (OpenNext strategy)
- `sstAppName`: SST application name (SST strategy)
- `sstDomainName`: Custom domain for SST deployment (SST strategy, optional — leave empty to skip)

### Customization

1. **Add new environments**: Create new variable files and update the main pipeline
2. **Modify deployment strategies**: Update the respective template files
3. **Add new applications**: Extend the build artifacts and deployment templates
4. **Custom domain setup**: Configure domain variables for SST and CDK deployments

## 🧪 Testing

The pipeline includes comprehensive testing:

- **Linting**: ESLint across all packages
- **Type checking**: TypeScript validation
- **Unit tests**: Jest/Vitest test execution
- **Test reporting**: JUnit XML and coverage reports

## 🔍 Monitoring

### Pipeline Monitoring

- Azure DevOps provides built-in pipeline monitoring
- View logs, artifacts, and test results in the pipeline interface
- Set up notifications for pipeline failures

### Application Monitoring

- **S3 + CloudFront**: Monitor via AWS CloudWatch
- **SST**: Built-in monitoring and logging
- **CDK**: CloudWatch integration for Lambda and other resources
- **ECS**: Task and service monitoring in ECS console

## 🚨 Troubleshooting

### Common Issues

1. **AWS Permissions**: Ensure service connections have adequate permissions
2. **Variable Configuration**: Verify all required variables are set correctly
3. **Amplify App Conflicts**: Check for existing Amplify apps with same names
4. **Docker Issues**: Ensure build agents have Docker installed
5. **CDK Bootstrap**: CDK environments may need bootstrapping

### Debugging

- Check pipeline logs for detailed error messages
- Verify AWS resource creation in respective AWS consoles
- Use Azure DevOps variable debugging to inspect runtime values

## 📚 Additional Resources

- [AWS Amplify Gen 2 Documentation](https://docs.amplify.aws/)
- [SST Documentation](https://docs.sst.dev/)
- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [OpenNext Documentation](https://open-next.js.org/)
- [Azure DevOps Documentation](https://docs.microsoft.com/azure/devops/)

## 🤝 Contributing

1. Test changes in a feature branch
2. Update documentation for any new features
3. Ensure all deployment strategies are tested
4. Follow Azure DevOps YAML best practices
