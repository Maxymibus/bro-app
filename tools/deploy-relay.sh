#!/usr/bin/env bash
# Creates (or updates) Bro's translation relay on Azure and hands its address and secret to GitHub,
# so the next TestFlight build translates with Azure OpenAI. Safe to run again: it only updates.
#   bash tools/deploy-relay.sh
# Needs: az signed in (az login), gh signed in as Maxymibus. Everything lives in resource group rg-bro.
#   - Azure OpenAI (keyless; key login off), deployment gpt-5.4-mini, EU data zone
#   - App Service F1 (free) running relay/, with a managed identity that may use that OpenAI resource
# The relay secret is generated once, kept in the web app's settings and GitHub secrets, never printed.
set -euo pipefail
export MSYS_NO_PATHCONV=1   # Git Bash on Windows would turn /subscriptions/... scopes into file paths
cd "$(dirname "$0")/.."

RG=rg-bro
LOC=swedencentral
REPO=Maxymibus/bro-app
SUFFIX=$(az account show --query id -o tsv | tr -d '-' | cut -c1-8)
AOAI=bro-openai-$SUFFIX
PLAN=bro-plan
APP=bro-relay-$SUFFIX
DEPLOYMENT=gpt-5.4-mini
MODEL_VERSION=2026-03-17

echo "== Resource group $RG ($LOC)"
az group create -n $RG -l $LOC -o none

echo "== Azure OpenAI $AOAI"
if ! az cognitiveservices account show -g $RG -n $AOAI -o none 2>/dev/null; then
  az cognitiveservices account create -g $RG -n $AOAI -l $LOC --kind OpenAI --sku S0 \
    --custom-domain $AOAI --yes -o none
fi
az resource update -g $RG -n $AOAI --resource-type Microsoft.CognitiveServices/accounts \
  --set properties.disableLocalAuth=true -o none
AOAI_ID=$(az cognitiveservices account show -g $RG -n $AOAI --query id -o tsv)
AOAI_ENDPOINT=$(az cognitiveservices account show -g $RG -n $AOAI --query properties.endpoint -o tsv)

if ! az cognitiveservices account deployment show -g $RG -n $AOAI --deployment-name $DEPLOYMENT -o none 2>/dev/null; then
  az cognitiveservices account deployment create -g $RG -n $AOAI --deployment-name $DEPLOYMENT \
    --model-format OpenAI --model-name $DEPLOYMENT --model-version $MODEL_VERSION \
    --sku-name DataZoneStandard --sku-capacity 20 -o none
fi

echo "== App Service $APP (F1, free)"
az appservice plan show -g $RG -n $PLAN -o none 2>/dev/null ||
  az appservice plan create -g $RG -n $PLAN -l $LOC --is-linux --sku F1 -o none
az webapp show -g $RG -n $APP -o none 2>/dev/null ||
  az webapp create -g $RG -p $PLAN -n $APP --runtime "NODE:22-lts" -o none
az webapp update -g $RG -n $APP --https-only true -o none
PRINCIPAL=$(az webapp identity assign -g $RG -n $APP --query principalId -o tsv)

echo "== Let the relay's identity use Azure OpenAI"
if [ -z "$(az role assignment list --assignee "$PRINCIPAL" --scope "$AOAI_ID" --role 'Cognitive Services OpenAI User' --query '[0].id' -o tsv)" ]; then
  for i in 1 2 3 4 5 6; do   # a brand-new identity can take a minute to appear
    az role assignment create --assignee-object-id "$PRINCIPAL" --assignee-principal-type ServicePrincipal \
      --role 'Cognitive Services OpenAI User' --scope "$AOAI_ID" -o none && break
    sleep 20
  done
fi

echo "== Relay settings"
KEY=$(az webapp config appsettings list -g $RG -n $APP --query "[?name=='BRO_RELAY_KEY'].value | [0]" -o tsv)
[ -n "$KEY" ] || KEY=$(python -c "import secrets; print(secrets.token_urlsafe(32))")
az webapp config appsettings set -g $RG -n $APP -o none --settings \
  AZURE_OPENAI_ENDPOINT="$AOAI_ENDPOINT" AZURE_OPENAI_DEPLOYMENT=$DEPLOYMENT BRO_RELAY_KEY="$KEY" \
  SCM_DO_BUILD_DURING_DEPLOYMENT=false
az webapp config set -g $RG -n $APP --startup-file "node server.js" -o none

echo "== Deploy relay/"
ZIP=$(mktemp -d)/relay.zip
python -c "import shutil,sys; shutil.make_archive(sys.argv[1][:-4], 'zip', 'relay')" "$ZIP"
az webapp deploy -g $RG -n $APP --src-path "$ZIP" --type zip -o none

URL="https://$(az webapp show -g $RG -n $APP --query defaultHostName -o tsv)"

echo "== GitHub secrets on $REPO"
export GH_TOKEN=$(gh auth token --user "${REPO%%/*}")
gh secret set BRO_RELAY_URL -R $REPO --body "$URL"
printf %s "$KEY" | gh secret set BRO_RELAY_KEY -R $REPO

echo "== Test translation (role assignments can take a few minutes to apply)"
for i in $(seq 1 20); do
  OUT=$(curl -s -m 60 -X POST "$URL/translate" -H "content-type: application/json" -H "x-bro-key: $KEY" \
    -d '{"text":"Husk madpakke og regntøj i morgen.","from":"Danish","to":"English"}' || true)
  echo "$OUT" | grep -q '"text"' && { echo "OK: $OUT"; echo "Relay: $URL"; exit 0; }
  echo "  not yet: $OUT"; sleep 30
done
echo "The relay did not answer with a translation. Check: az webapp log tail -g $RG -n $APP"; exit 1
