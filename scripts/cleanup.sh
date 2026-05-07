#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
# Cleanup script — Amplify Gen 2 Full-Stack Resources
#
# Tears down resources created by the Azure DevOps pipeline:
#   - Amplify backend (Amplify app + branch + CDK stacks)
#   - React frontend (CloudFormation stack + retained S3 bucket)
#   - Next.js SST frontend (SST Ion state + provisioned infra)
#
# Usage:
#   ./scripts/cleanup.sh <env> <target>             # dry-run
#   ./scripts/cleanup.sh <env> <target> --force     # actually delete
#
#   <env>    ∈ { dev | staging | prod }
#   <target> ∈ { all | backend | react | nextjs-sst }
#
# Prerequisites:
#   - AWS CLI v2 configured with admin-level credentials for the
#     target account.
#   - For nextjs-sst: run from the repo root (needs apps/next-app/).
#   - python3 available on PATH (used for S3 version cleanup).
#
# ⚠️  This script is DESTRUCTIVE. It deletes infrastructure and
#     data. Always run without --force first to preview.
# ──────────────────────────────────────────────────────────────

set -euo pipefail

# ── Args ─────────────────────────────────────────────────────
usage() {
    echo "usage: $0 <dev|staging|prod> <all|backend|react|nextjs-sst> [--force]" >&2
    exit 2
}

[[ $# -lt 2 ]] && usage

ENV="$1"
TARGET="$2"
MODE="${3:-dry-run}"

case "$ENV" in
    dev|staging|prod) ;;
    *) echo "error: env must be one of dev|staging|prod (got: $ENV)" >&2; exit 2 ;;
esac

case "$TARGET" in
    all|backend|react|nextjs-sst) ;;
    *) echo "error: target must be one of all|backend|react|nextjs-sst (got: $TARGET)" >&2; exit 2 ;;
esac

if [[ "$MODE" != "dry-run" && "$MODE" != "--force" ]]; then
    echo "error: third arg must be --force or omitted (got: $MODE)" >&2
    exit 2
fi

DRY_RUN=true
[[ "$MODE" == "--force" ]] && DRY_RUN=false

# ── Configuration ────────────────────────────────────────────
# Update these to match your .azuredevops/variables/<env>.yml
APP_NAME_PREFIX="azure-pipeline-amplify-gen-2"
AMPLIFY_APP_NAME="${APP_NAME_PREFIX}-${ENV}"
STACK_NAME="${APP_NAME_PREFIX}-${ENV}-frontend"
BUCKET_NAME="${APP_NAME_PREFIX}-${ENV}"
SST_APP_NAME="amplify-gen2-nextjs"
SST_STAGE="$ENV"
REGION="${AWS_REGION:-us-east-1}"

# ── Helpers ──────────────────────────────────────────────────
log()  { printf '\n\033[1m==>\033[0m %s\n' "$*"; }
warn() { printf '\n\033[33mWARN:\033[0m %s\n' "$*"; }
err()  { printf '\n\033[31mERR:\033[0m %s\n' "$*" >&2; }
run()  {
    echo "  $ $*"
    if ! $DRY_RUN; then "$@"; fi
}

empty_versioned_bucket() {
    local bucket="$1"
    local region="$2"

    if ! aws s3api head-bucket --bucket "$bucket" --region "$region" >/dev/null 2>&1; then
        warn "Bucket $bucket not found. Skipping."
        return
    fi

    log "Emptying bucket s3://$bucket (all versions + delete markers)"
    run aws s3 rm "s3://$bucket" --recursive --region "$region" 2>/dev/null || true

    if $DRY_RUN; then
        echo "  (would delete all object versions — skipping in dry-run)"
        return
    fi

    while :; do
        PAGE=$(aws s3api list-object-versions \
            --bucket "$bucket" \
            --region "$region" \
            --max-items 1000 \
            --output json 2>/dev/null || echo '{}')

        OBJECTS=$(echo "$PAGE" | python3 -c '
import json, sys
page = json.load(sys.stdin)
items = []
for v in page.get("Versions") or []:
    items.append({"Key": v["Key"], "VersionId": v["VersionId"]})
for m in page.get("DeleteMarkers") or []:
    items.append({"Key": m["Key"], "VersionId": m["VersionId"]})
print(json.dumps({"Objects": items, "Quiet": True}) if items else "")
')
        [[ -z "$OBJECTS" ]] && break

        aws s3api delete-objects \
            --bucket "$bucket" \
            --region "$region" \
            --delete "$OBJECTS" >/dev/null
    done

    log "Deleting bucket s3://$bucket"
    aws s3api delete-bucket --bucket "$bucket" --region "$region"
}

# ── Banner ───────────────────────────────────────────────────
cat <<BANNER

╔══════════════════════════════════════════════════════════════╗
║  CLEANUP — $TARGET ($ENV)
╠══════════════════════════════════════════════════════════════╣
║  Region        : $REGION
║  Mode          : $([[ "$DRY_RUN" == true ]] && echo "DRY-RUN (no changes)" || echo "⚠️  FORCE (will delete)")
╚══════════════════════════════════════════════════════════════╝

BANNER

# ── Pre-flight ───────────────────────────────────────────────
log "Verifying caller identity"
aws sts get-caller-identity --output table

if [[ "$ENV" == "prod" ]]; then
    warn "Target environment is PROD. This is destructive and cannot be undone."
fi

# ── Interactive confirmation in --force mode ─────────────────
if ! $DRY_RUN; then
    echo
    read -r -p "Type '$ENV' to confirm deletion: " CONFIRM
    if [[ "$CONFIRM" != "$ENV" ]]; then
        echo "Confirmation failed. Aborting." >&2
        exit 1
    fi
fi

# ══════════════════════════════════════════════════════════════
# TARGET: backend (Amplify Gen 2)
# ══════════════════════════════════════════════════════════════
cleanup_backend() {
    log "Cleaning up Amplify backend: $AMPLIFY_APP_NAME"

    # Find the Amplify app ID
    APP_ID=$(aws amplify list-apps \
        --query "apps[?name=='$AMPLIFY_APP_NAME'].appId" \
        --output text --region "$REGION" 2>/dev/null || echo "")

    if [[ -z "$APP_ID" || "$APP_ID" == "None" ]]; then
        warn "Amplify app '$AMPLIFY_APP_NAME' not found. Skipping."
    else
        log "Found Amplify app: $APP_ID"

        # Delete the environment branch
        log "Deleting branch '$ENV' from app $APP_ID"
        run aws amplify delete-branch \
            --app-id "$APP_ID" \
            --branch-name "$ENV" \
            --region "$REGION" 2>/dev/null || warn "Branch '$ENV' not found or already deleted."

        # Delete the Amplify app (only if no other branches remain)
        REMAINING=$(aws amplify list-branches \
            --app-id "$APP_ID" \
            --region "$REGION" \
            --query "branches[].branchName" \
            --output text 2>/dev/null || echo "")

        if [[ -z "$REMAINING" || "$REMAINING" == "None" ]]; then
            log "No remaining branches. Deleting Amplify app $APP_ID"
            run aws amplify delete-app \
                --app-id "$APP_ID" \
                --region "$REGION"
        else
            warn "Other branches still exist ($REMAINING). Keeping app $APP_ID."
        fi
    fi

    # Delete the CDK-deployed backend stack.
    # Amplify Gen 2 creates a stack named like:
    #   amplify-<hash>-<branch>-branch-<hash>
    # We search for stacks containing the app name.
    log "Looking for CDK backend stacks..."
    BACKEND_STACKS=$(aws cloudformation list-stacks \
        --region "$REGION" \
        --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE \
        --query "StackSummaries[?contains(StackName, 'amplify') && contains(StackName, '$ENV')].StackName" \
        --output text 2>/dev/null || echo "")

    if [[ -z "$BACKEND_STACKS" || "$BACKEND_STACKS" == "None" ]]; then
        warn "No CDK backend stacks found for '$ENV'."
    else
        for STACK in $BACKEND_STACKS; do
            log "Deleting backend stack: $STACK"
            run aws cloudformation delete-stack \
                --stack-name "$STACK" \
                --region "$REGION"
            if ! $DRY_RUN; then
                log "Waiting for $STACK deletion..."
                aws cloudformation wait stack-delete-complete \
                    --stack-name "$STACK" \
                    --region "$REGION" || warn "Stack $STACK deletion may not have completed cleanly."
            fi
        done
    fi

    # Clean up the CDK bootstrap SSM parameter used by Amplify
    log "Removing CDK bootstrap SSM parameter (if exists)"
    run aws ssm delete-parameter \
        --name "/cdk-bootstrap/hnb659fds/version" \
        --region "$REGION" 2>/dev/null || true
}

# ══════════════════════════════════════════════════════════════
# TARGET: react (S3 + CloudFront OAC stack)
# ══════════════════════════════════════════════════════════════
cleanup_react() {
    log "Cleaning up React frontend: stack=$STACK_NAME, bucket=$BUCKET_NAME"

    # 1. Empty and delete the versioned bucket
    empty_versioned_bucket "$BUCKET_NAME" "$REGION"

    # 2. Delete the CloudFormation stack
    if aws cloudformation describe-stacks \
            --stack-name "$STACK_NAME" \
            --region "$REGION" >/dev/null 2>&1; then
        log "Deleting stack $STACK_NAME (CloudFront disable + delete can take 15-30 min)"
        run aws cloudformation delete-stack \
            --stack-name "$STACK_NAME" \
            --region "$REGION"

        if ! $DRY_RUN; then
            log "Waiting for stack deletion to complete..."
            aws cloudformation wait stack-delete-complete \
                --stack-name "$STACK_NAME" \
                --region "$REGION" || {
                warn "Stack deletion did not complete cleanly. Check the CloudFormation console."
            }
            echo "  Stack deleted."
        fi
    else
        warn "Stack $STACK_NAME not found. Skipping."
    fi
}

# ══════════════════════════════════════════════════════════════
# TARGET: nextjs-sst (SST Ion)
# ══════════════════════════════════════════════════════════════
cleanup_nextjs_sst() {
    log "Cleaning up Next.js SST frontend: app=$SST_APP_NAME, stage=$SST_STAGE"

    # SST Ion's `sst remove` tears down all Pulumi-managed resources
    # for the given stage. Must run from the app directory.
    if [[ ! -f "apps/next-app/sst.config.ts" ]]; then
        err "Cannot find apps/next-app/sst.config.ts. Run this script from the repo root."
        exit 1
    fi

    log "Running 'sst remove --stage $SST_STAGE' in apps/next-app/"
    if $DRY_RUN; then
        echo "  $ (cd apps/next-app && npx sst remove --stage $SST_STAGE)"
        echo "  (skipped in dry-run)"
    else
        (cd apps/next-app && npx sst remove --stage "$SST_STAGE")
    fi

    # Clean up SST bootstrap resources (optional — only do this if
    # no other SST apps share this account/region).
    echo
    read -r -p "  Also remove SST bootstrap resources (state bucket, ECR repo, SSM)? [y/N]: " REMOVE_BOOTSTRAP
    if [[ "$REMOVE_BOOTSTRAP" =~ ^[Yy]$ ]]; then
        log "Removing SST bootstrap SSM parameter"
        run aws ssm delete-parameter \
            --name "/sst/bootstrap" \
            --region "$REGION" 2>/dev/null || true

        # Find and empty the SST state bucket
        SST_STATE_BUCKET=$(aws s3api list-buckets \
            --query "Buckets[?starts_with(Name, 'sst-state-')].Name" \
            --output text 2>/dev/null || echo "")

        if [[ -n "$SST_STATE_BUCKET" && "$SST_STATE_BUCKET" != "None" ]]; then
            for BUCKET in $SST_STATE_BUCKET; do
                empty_versioned_bucket "$BUCKET" "$REGION"
            done
        fi

        # Find and delete the SST asset bucket
        SST_ASSET_BUCKET=$(aws s3api list-buckets \
            --query "Buckets[?starts_with(Name, 'sst-asset-')].Name" \
            --output text 2>/dev/null || echo "")

        if [[ -n "$SST_ASSET_BUCKET" && "$SST_ASSET_BUCKET" != "None" ]]; then
            for BUCKET in $SST_ASSET_BUCKET; do
                empty_versioned_bucket "$BUCKET" "$REGION"
            done
        fi

        # Delete the SST ECR repository
        log "Deleting ECR repository sst-asset (if exists)"
        run aws ecr delete-repository \
            --repository-name "sst-asset" \
            --region "$REGION" \
            --force 2>/dev/null || true
    else
        echo "  Skipping SST bootstrap cleanup."
    fi
}

# ── Dispatch ─────────────────────────────────────────────────
case "$TARGET" in
    all)
        cleanup_backend
        cleanup_react
        cleanup_nextjs_sst
        ;;
    backend)
        cleanup_backend
        ;;
    react)
        cleanup_react
        ;;
    nextjs-sst)
        cleanup_nextjs_sst
        ;;
esac

# ── Done ─────────────────────────────────────────────────────
log "Cleanup complete."
if $DRY_RUN; then
    echo
    echo "This was a dry-run. Re-run with --force to actually delete resources."
fi
