# React App

Single-page React application built with Vite. Deployed to a private Amazon S3 bucket fronted by Amazon CloudFront with Origin Access Control (OAC).

## Tech stack

- **React 18** with TypeScript
- **Vite** for dev server and production builds
- **@repo/ui** shared component library (CounterButton, Link)
- **AWS Amplify JS** for connecting to the AWS Amplify Gen 2 backend (auth + data)

## Getting started

From the monorepo root:

```bash
# Install all workspace dependencies
yarn install

# Start the dev server (port 3001)
yarn workspace react-app dev
```

Or from this directory:

```bash
yarn dev
```

The app runs at `http://localhost:3001`.

## Scripts

| Script             | Description                        |
| ------------------ | ---------------------------------- |
| `yarn dev`         | Start Vite dev server on port 3001 |
| `yarn build`       | Production build → `dist/`         |
| `yarn lint`        | ESLint with zero-warning threshold |
| `yarn check-types` | TypeScript type checking (no emit) |

## Project structure

```
src/
├── app/
│   ├── index.tsx       # Root App component
│   └── styles.css      # App-level styles
├── main.tsx            # Entry point (React root)
└── index.css           # Global styles
```

## Amplify integration

The app consumes `amplify_outputs.json` from `packages/backend/` at runtime. During CI/CD, the pipeline:

1. Deploys the Amplify backend and publishes `amplify_outputs.json`.
2. Copies the outputs file into `dist/` during the S3 sync step.

For local development, generate the outputs by running the Amplify sandbox from `packages/backend/`:

```bash
cd packages/backend
npx ampx sandbox
```

This creates `packages/backend/amplify_outputs.json` which the app can import.

## Deployment

Deployed via the Azure DevOps pipeline using the `react-s3-cloudfront` strategy:

- Private S3 bucket (Block Public Access enabled, versioned, encrypted).
- CloudFront distribution with OAC — no public bucket policy needed.
- Managed `SecurityHeadersPolicy` (HSTS, X-Content-Type-Options, etc.).
- SPA fallback: CloudFront maps 403/404 → `/index.html`.
- Hashed assets get `max-age=31536000,immutable`; HTML gets `max-age=0,must-revalidate`.

See [`.azuredevops/templates/frontend/react-s3-cloudfront.yml`](../../.azuredevops/templates/frontend/react-s3-cloudfront.yml) for the full deployment template.

## Environment variables

None required for the build. The app reads backend config from `amplify_outputs.json` at runtime.
