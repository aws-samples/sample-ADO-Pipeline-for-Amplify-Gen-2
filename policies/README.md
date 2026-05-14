# IAM Policies

Scoped IAM policies for the CI/CD pipeline role. These are **not** attached
automatically — an account administrator applies them once per target AWS
account.

## Required policies for the pipeline role

The pipeline role needs three policies attached:

| Policy                        | Type               | Purpose                                                                                                                                                                                 |
| ----------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AdministratorAccess-Amplify` | AWS-managed        | AWS Amplify Gen 2 backend deployment via `ampx pipeline-deploy` (includes CDK execution role assumption, SSM bootstrap read, AWS CloudFormation, AWS AppSync, Amazon Cognito, Amazon DynamoDB, AWS Lambda, IAM, etc.) |
| `frontend-deploy-policy.json` | Custom (this repo) | React Amazon S3 + Amazon CloudFront (OAC) stack deployment                                                                                                                                            |
| `sst-deploy-policy.json`      | Custom (this repo) | Next.js SST Ion deployment                                                                                                                                                              |

> **CDK bootstrap** is a one-time operation run manually with admin credentials
> (`npx cdk bootstrap aws://<ACCOUNT_ID>/<REGION>`). The pipeline role does not
> need permissions to bootstrap — it only needs to read the bootstrap SSM
> parameter and assume the CDK execution roles, both of which are covered by
> `AdministratorAccess-Amplify`.

## Attaching the managed policy

```bash
aws iam attach-role-policy \
  --role-name <PIPELINE_ROLE_NAME> \
  --policy-arn arn:aws:iam::aws:policy/AdministratorAccess-Amplify
```

## Placeholders in custom policies

Before applying the custom policy files, replace these placeholders:

| Placeholder            | Description                                                       | Example                                                         |
| ---------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------- |
| `<ACCOUNT_ID>`         | Target AWS account ID                                             | `123456789012`                                                  |
| `<STACK_NAME_PREFIX>`  | CloudFormation stack name prefix matching your app                | `my-app`                                                        |
| `<BUCKET_NAME_PREFIX>` | S3 bucket name prefix matching your app                           | `my-app`                                                        |

> **Note (sst-deploy-policy.json only):** The `SstIamRoleManagement` statement
> references `SstPermissionsBoundary`. You must create this policy in the target
> account before the pipeline can create IAM roles. See the "SST permissions boundary"
> section in the root README for guidance.

## Custom policy files

| File                          | Purpose                                                                                                                                                                                                                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend-deploy-policy.json` | Lets the pipeline deploy the React S3 + CloudFront (OAC) stack, sync objects to the origin bucket, and invalidate the distribution.                                                                                                                                                    |
| `sst-deploy-policy.json`      | Lets the pipeline deploy the Next.js app via SST (bootstrap SSM marker, state/asset buckets, ECR, and the full set of actions SST exercises — CloudFormation, S3, CloudFront, Lambda, DynamoDB, IAM, SQS, SNS, EventBridge, CloudWatch Logs, ACM, Route 53, CloudFront KeyValueStore). |

## Applying custom policies

```bash
# Replace placeholders in the JSON first, then create and attach:
aws iam create-policy \
  --policy-name <PolicyName> \
  --policy-document file://policies/<filename>.json

aws iam attach-role-policy \
  --role-name <PIPELINE_ROLE_NAME> \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/<PolicyName>
```

To update an existing policy version in place:

```bash
aws iam create-policy-version \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/<PolicyName> \
  --policy-document file://policies/<filename>.json \
  --set-as-default
```

## Scope notes

- **`AdministratorAccess-Amplify`** is an AWS-managed policy maintained
  by the Amplify team. It grants the broad set of permissions Amplify
  Gen 2 needs (AppSync, Cognito, DynamoDB, Lambda, IAM role creation,
  S3, CloudFormation, SSM, etc.) without granting full admin. It also
  covers reading the CDK bootstrap SSM parameter and assuming CDK
  execution roles.

- **`frontend-deploy-policy.json`**: S3 and CloudFormation statements
  are scoped to resources matching `<BUCKET_NAME_PREFIX>` /
  `<STACK_NAME_PREFIX>`. CloudFront actions use `Resource: "*"` because
  most CloudFront actions do not support resource-level restrictions.

- **`sst-deploy-policy.json`**: SST bootstrap resources (SSM, S3, ECR)
  are scoped to the `sst-*` naming convention SST uses. The
  `SstAppInfraReadWrite` statement uses `Resource: "*"` because SST
  generates resource names dynamically per stage. IAM role management
  (`SstIamRoleManagement`) is scoped to `arn:aws:iam::<ACCOUNT_ID>:role/sst-*`
  and requires a permissions boundary (`SstPermissionsBoundary`) to
  prevent privilege escalation. `iam:PassRole` is constrained to
  `sst-*` roles and limited via `iam:PassedToService` to Lambda, Edge
  Lambda, CloudFront, and EventBridge.

  **Important:** You must create the `SstPermissionsBoundary` policy in
  each target account before attaching the SST deploy policy. This
  boundary caps what SST-created roles (Lambda execution roles) can do.
  A minimal boundary should allow: DynamoDB CRUD, S3 read/write on app
  buckets, SQS send/receive, CloudWatch Logs write, and SSM parameter
  read — while denying IAM write and infrastructure-level actions.

## Summary: one-time setup commands

```bash
# 1. CDK bootstrap (admin credentials, one-time per account/region)
npx cdk bootstrap aws://<ACCOUNT_ID>/<REGION>

# 2. Attach managed Amplify policy to pipeline role
aws iam attach-role-policy \
  --role-name <PIPELINE_ROLE_NAME> \
  --policy-arn arn:aws:iam::aws:policy/AdministratorAccess-Amplify

# 3. Create and attach React frontend policy
aws iam create-policy \
  --policy-name ReactFrontendDeploy \
  --policy-document file://policies/frontend-deploy-policy.json
aws iam attach-role-policy \
  --role-name <PIPELINE_ROLE_NAME> \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/ReactFrontendDeploy

# 4. Create and attach SST deploy policy
aws iam create-policy \
  --policy-name SstNextjsDeploy \
  --policy-document file://policies/sst-deploy-policy.json
aws iam attach-role-policy \
  --role-name <PIPELINE_ROLE_NAME> \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/SstNextjsDeploy
```
