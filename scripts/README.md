# Scripts

Utility scripts for managing the deployed infrastructure.

## cleanup.sh

Unified teardown script for all resources provisioned by the Azure DevOps pipeline.

### Usage

```bash
./scripts/cleanup.sh <env> <target> [--force]
```

| Argument   | Values                                  | Description                                                                                    |
| ---------- | --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `<env>`    | `dev`, `staging`, `prod`                | Target environment                                                                             |
| `<target>` | `all`, `backend`, `react`, `nextjs-sst` | Which resources to remove                                                                      |
| `--force`  | _(optional)_                            | Actually delete. Without this flag the script runs in dry-run mode (preview only, no changes). |

### Examples

```bash
# Preview what would be deleted (safe, no changes)
./scripts/cleanup.sh dev all
./scripts/cleanup.sh staging react
./scripts/cleanup.sh prod nextjs-sst

# Actually delete
./scripts/cleanup.sh dev all --force
./scripts/cleanup.sh dev backend --force
./scripts/cleanup.sh staging react --force
./scripts/cleanup.sh prod nextjs-sst --force
```

### Targets

| Target       | What it removes                                                                                                                                                                                                             |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend`    | Amplify app + environment branch, CDK-deployed backend CloudFormation stacks, CDK bootstrap SSM parameter                                                                                                                   |
| `react`      | CloudFormation stack (CloudFront distribution + OAC + bucket policy), the retained S3 bucket and all object versions                                                                                                        |
| `nextjs-sst` | Runs `sst remove --stage <env>` to tear down all Pulumi-managed resources (Lambda, CloudFront, DynamoDB, SQS, ECR images, etc.). Optionally removes SST bootstrap resources (state/asset buckets, ECR repo, SSM parameter). |
| `all`        | All of the above in sequence                                                                                                                                                                                                |

### Prerequisites

- AWS CLI v2 configured with admin-level credentials for the target account.
- `python3` on PATH (used for S3 versioned-object cleanup).
- For `nextjs-sst`: run from the **repo root** (the script `cd`s into `apps/next-app/`).
- The script must be executable: `chmod +x scripts/cleanup.sh`.

### Safety features

- **Dry-run by default** — omitting `--force` previews actions without making changes.
- **Interactive confirmation** — when `--force` is used, you must type the environment name to proceed.
- **Prod warning** — extra caution message when targeting production.
- **SST bootstrap opt-in** — removing SST bootstrap resources (shared across apps in the same account) requires a separate `y/N` prompt.

### Configuration

Resource names are derived from the `APP_NAME_PREFIX` variable at the top of the script. Update it if your naming convention differs from the default (`azure-pipeline-amplify-gen-2`).

```bash
# In scripts/cleanup.sh
APP_NAME_PREFIX="azure-pipeline-amplify-gen-2"
```

This prefix drives:

- Amplify app name: `${APP_NAME_PREFIX}-${ENV}`
- CloudFormation stack: `${APP_NAME_PREFIX}-${ENV}-frontend`
- S3 bucket: `${APP_NAME_PREFIX}-${ENV}`
