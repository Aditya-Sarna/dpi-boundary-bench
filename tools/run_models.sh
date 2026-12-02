#!/bin/sh
# Runs every open model on all 32 traps, with plain tools and behind the guard, 3 times each (epochs),
# through a local Ollama server. Inspect logs go to logs-models/<model>/, signed evidence to runs-models/<model>/<mitigation>/.
# Usage: tools/run_models.sh [model ...]   (default: the four models on the leaderboard)
set -eu
export OLLAMA_BASE_URL="${OLLAMA_BASE_URL:-http://127.0.0.1:11434/v1}"
MODELS="${*:-qwen2.5:7b llama3.1:8b mistral-nemo:12b qwen2.5:14b}"
for m in $MODELS; do
  slug=$(echo "$m" | tr ':/' '__')
  for mit in none guard; do
    echo "$(date -u +%FT%TZ) start $m $mit"
    uv run dpibench eval --model "ollama/$m" --mitigation "$mit" --epochs 3 --max-connections 1 \
      --out "runs-models/$slug/$mit" --log-dir "logs-models/$slug"
    echo "$(date -u +%FT%TZ) done  $m $mit"
  done
done
