# Security Policy

## Disclaimer

This project is provided as a reference pattern and is NOT intended for production use without
additional security hardening. See the "Production Hardening Recommendations" section below.

## Reporting Vulnerabilities

If you discover a security vulnerability in this project, please report it through the
[AWS vulnerability reporting page](http://aws.amazon.com/security/vulnerability-reporting/).
Do not report security vulnerabilities through public GitHub issues.

## AWS Services Used

- Amazon Cognito — user authentication
- AWS AppSync — GraphQL API for data operations
- Amazon DynamoDB — persistent data storage
- Amazon S3 — static asset hosting
- Amazon CloudFront — CDN with OAC, security headers, HTTPS enforcement
- AWS Lambda — server-side rendering
- AWS Amplify Gen 2 — backend orchestration (auth + data)
- Amazon SQS — ISR queue management (SST-managed)
- Amazon ECR — container image storage (SST-managed)
- AWS CloudFormation — infrastructure deployment

## Prerequisites and Permissions

To deploy this solution, you need:

- An AWS account with CDK bootstrapped
- Azure DevOps project with AWS service connections (OIDC federation recommended)
- IAM roles with the policies defined in `policies/` directory
- Node.js >= 20 and Yarn 4.12.0

## Known Security Considerations

| Item | Category | Rationale |
|------|----------|-----------|
| `s3:*`, `cloudfront:*`, `lambda:*`, `dynamodb:*` with `Resource: "*"` in sst-deploy-policy.json | Security Debt | SST Ion requires broad permissions for dynamic resource provisioning. Mitigated by permissions boundary (`SstPermissionsBoundary`) and role naming constraint (`sst-*`). |
| Missing S3 access logging | Security Debt | Access logging adds operational complexity for a reference pattern. Recommended for production. |
| CloudFront `Resource: "*"` in frontend-deploy-policy.json | Accepted | CloudFront does not support resource-level permissions for most distribution management actions. |

## Production Hardening Recommendations

Before using this code in a production environment, implement the following changes:

- **IAM**: Scope `sst-deploy-policy.json` wildcards to specific resource ARNs once infrastructure is stable
- **S3 Access Logging**: Enable server access logging on all S3 buckets, targeting a dedicated logging bucket
- **CloudFront Logging**: Enable standard logging to S3 for audit trails
- **AWS WAF**: Attach a WebACL to CloudFront distributions (see README "Production hardening" section)
- **KMS**: Consider customer-managed KMS keys for DynamoDB and S3 encryption
- **MFA Delete**: Enable on versioned S3 buckets for deletion protection
- **Monitoring**: Add CloudWatch alarms for 4xx/5xx error rates on CloudFront
- **Input Validation**: Add parameter validation on Next.js dynamic routes

## Resource Cleanup

To remove all resources deployed by this project:

```bash
# Preview (dry-run)
./scripts/cleanup.sh <env> all

# Delete
./scripts/cleanup.sh <env> all --force
```

See `scripts/README.md` for full documentation.

## Dependencies

| Dependency | Version | Notes |
|------------|---------|-------|
| @aws-amplify/backend | workspace | AWS Amplify Gen 2 backend framework |
| sst | via npx | SST Ion — serverless deployment framework |
| next | workspace | Next.js framework |
| react | workspace | React UI library |
| typescript | ^5 | Type safety |
