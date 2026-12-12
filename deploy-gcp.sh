#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Boluxs AetherFlash AI Arbitrage - Google Cloud Production Deployment Script
# ==============================================================================
PROJECT_ID="${GCP_PROJECT_ID:-argon-respect-rq6d2}"
REGION="${GCP_REGION:-europe-west2}"
AR_REPO="${AR_REPO:-aetherflash-repo}"
SERVICE_NAME="${SERVICE_NAME:-aetherflash-arbitrage-app}"

echo ">>> Configuring Google Cloud project: ${PROJECT_ID} (region: ${REGION})"
gcloud config set project "${PROJECT_ID}"

echo ">>> Enabling required Google Cloud & Firebase services..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  firestore.googleapis.com \
  cloudfunctions.googleapis.com \
  cloudscheduler.googleapis.com \
  pubsub.googleapis.com

echo ">>> Ensuring Artifact Registry repository (${AR_REPO}) exists..."
gcloud artifacts repositories describe "${AR_REPO}" --location="${REGION}" >/dev/null 2>&1 || \
  gcloud artifacts repositories create "${AR_REPO}" \
    --repository-format=docker \
    --location="${REGION}" \
    --description="Boluxs AetherFlash AI Arbitrage Cloud Run images"

echo ">>> Checking Secret Manager secret GEMINI_API_KEY..."
if ! gcloud secrets describe GEMINI_API_KEY >/dev/null 2>&1; then
  if [ -n "${GEMINI_API_KEY:-}" ]; then
    printf '%s' "${GEMINI_API_KEY}" | gcloud secrets create GEMINI_API_KEY --data-file=-
  else
    echo "ERROR: Secret GEMINI_API_KEY does not exist in project ${PROJECT_ID}."
    echo "Create it once via: printf 'YOUR_KEY' | gcloud secrets create GEMINI_API_KEY --data-file=-"
    exit 1
  fi
fi

PROJECT_NUMBER="$(gcloud projects describe "${PROJECT_ID}" --format='value(projectNumber)')"
gcloud secrets add-iam-policy-binding GEMINI_API_KEY \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor" >/dev/null

echo ">>> Building and deploying Cloud Run service via cloudbuild.yaml..."
gcloud builds submit --config cloudbuild.yaml \
  --substitutions="_REGION=${REGION},_AR_REPO=${AR_REPO},_SERVICE_NAME=${SERVICE_NAME}" \
  .

if command -v npx >/dev/null 2>&1; then
  echo ">>> Deploying hardened Firestore security rules & Cloud Functions..."
  npx firebase-tools deploy --only firestore:rules,functions --project "${PROJECT_ID}"
fi

SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --format='value(status.url)')"
echo ">>> Deployment complete! Live Cloud Run URL: ${SERVICE_URL}"
