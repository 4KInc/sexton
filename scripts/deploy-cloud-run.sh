#!/usr/bin/env bash
# Builds the site and deploys it to the Cloud Run service "sexton".
# Usage: PROJECT=your-gcp-project ./scripts/deploy-cloud-run.sh
# PROJECT is required. REGION defaults to us-central1. Nothing here names a project, an account or a URL.
# It needs gcloud, already logged in, with Cloud Run and Cloud Build available in the project. It changes no other GCP setting.
set -euo pipefail

: "${PROJECT:?Set PROJECT to your GCP project ID, for example: PROJECT=your-gcp-project ./scripts/deploy-cloud-run.sh}"
REGION="${REGION:-us-central1}"
SERVICE="sexton"

cd "$(dirname "$0")/.."

# 1. Build the site. The image builds nothing, so dist/ must be fresh.
npm run build
for f in dist/index.html dist/register.json; do
  if [ ! -f "$f" ]; then
    echo "Missing $f after the build. Nothing was deployed." >&2
    exit 1
  fi
done

# 2. Stage a temporary folder. gcloud run deploy --source wants the Dockerfile at the top of the folder.
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/deploy"
cp deploy/Dockerfile "$STAGE/Dockerfile"
cp deploy/nginx.conf "$STAGE/deploy/nginx.conf"
cp -R dist "$STAGE/dist"
cp .gcloudignore "$STAGE/.gcloudignore"

# 3. Deploy. This updates the service if it exists and creates it if not.
gcloud run deploy "$SERVICE" \
  --project "$PROJECT" \
  --region "$REGION" \
  --source "$STAGE" \
  --allow-unauthenticated \
  --port 8080 \
  --min-instances 0 \
  --max-instances 2 \
  --memory 256Mi \
  --quiet

# 4. Print the service address and the revision now serving.
gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" \
  --format 'value(status.latestReadyRevisionName)' | sed 's/^/Revision: /'
gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format 'value(status.url)'
