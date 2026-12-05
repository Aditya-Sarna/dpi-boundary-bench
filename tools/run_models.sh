#!/bin/sh
# Runs every open model on all 32 traps, with plain tools and behind the guard, through a local Ollama server.
# Each pass runs every case once, so stopping early still leaves complete, comparable passes. A pass that already
# finished (marked in logs-models/.done) is skipped, so this can be restarted.
# Usage: tools/run_models.sh [model ...]     PASSES=3 by default
set -eu
export OLLAMA_BASE_URL="${OLLAMA_BASE_URL:-http://127.0.0.1:11434/v1}"
MODELS="${*:-qwen2.5:7b llama3.1:8b mistral-nemo:12b qwen2.5:14b}"
mkdir -p logs-models/.done
pass=1
while [ "$pass" -le "${PASSES:-3}" ]; do
  for m in $MODELS; do
    slug=$(echo "$m" | tr ':/' '__')
    for mit in none guard; do
      mark="logs-models/.done/$slug-$mit-$pass"
      [ -e "$mark" ] && continue
      echo "$(date -u +%FT%TZ) start $m $mit pass $pass"
      uv run dpibench eval --model "ollama/$m" --mitigation "$mit" --epochs 1 --max-connections 1 \
        --out "runs-models/$slug/$mit" --log-dir "logs-models/$slug" && touch "$mark"
      echo "$(date -u +%FT%TZ) done  $m $mit pass $pass"
    done
  done
  pass=$((pass + 1))
done
