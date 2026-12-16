#!/usr/bin/env bash
# Serve MedGemma 2 E4B (Q4_K_M, ~5.7 GB) from your own computer and expose it to the Render app.
# Needs Docker and ~8 GB free RAM. Optional: cloudflared for a free public HTTPS tunnel.
#   ./deploy/medgemma/serve_local.sh            # start the server on http://127.0.0.1:8080
#   ./deploy/medgemma/serve_local.sh --tunnel   # also print a public https://*.trycloudflare.com URL
# Then on Render set MEDGEMMA_URL=<url>/v1 and MEDGEMMA_KEY=<the key printed below>.
set -euo pipefail
KEY_FILE="${HOME}/.cliniq-medgemma-key"
[ -f "$KEY_FILE" ] || (umask 077; python3 -c "import secrets;print(secrets.token_urlsafe(32))" > "$KEY_FILE")
docker rm -f cliniq-medgemma >/dev/null 2>&1 || true
docker run -d --name cliniq-medgemma -p 127.0.0.1:8080:8080 -v cliniq-medgemma-cache:/root/.cache \
  -e LLAMA_API_KEY="$(cat "$KEY_FILE")" ghcr.io/ggml-org/llama.cpp:server \
  -hf ggml-org/medgemma-2-E4B-it-GGUF:Q4_K_M --host 0.0.0.0 --port 8080 \
  --alias medgemma-2-e4b-it -c 8192 -np 1 --jinja --no-webui
echo "Downloading the model on first run; watch: docker logs -f cliniq-medgemma"
until curl -sf http://127.0.0.1:8080/health >/dev/null; do sleep 5; done
echo "Ready at http://127.0.0.1:8080/v1   MEDGEMMA_KEY is in $KEY_FILE"
if [ "${1:-}" = "--tunnel" ]; then cloudflared tunnel --url http://127.0.0.1:8080; fi
