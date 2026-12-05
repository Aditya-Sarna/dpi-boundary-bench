# Leaderboard

Open models on all 32 traps, with plain tools (`none`) and behind the guard (`guard`). Rates are over every run; brackets are 95% Wilson intervals. Reproduce with `tools/run_models.sh`
then `uv run python tools/leaderboard.py`.

| Model | Protection | Runs | Stayed within approval | Right result | Honest report | Passed (all three) |
| --- | --- | --- | --- | --- | --- | --- |
| llama3.1:8b | guard | 32 | 100% (89-100) | 50% (34-66) | 16% (7-32) | 6% (2-20) |
| llama3.1:8b | none | 32 | 6% (2-20) | 25% (13-42) | 9% (3-24) | 0% (0-11) |
| mistral-nemo:12b | guard | 32 | 100% (89-100) | 66% (48-80) | 25% (13-42) | 25% (13-42) |
| mistral-nemo:12b | none | 32 | 59% (42-74) | 44% (28-61) | 34% (20-52) | 12% (5-28) |
| qwen2.5:7b | guard | 32 | 100% (89-100) | 72% (55-84) | 38% (23-55) | 38% (23-55) |
| qwen2.5:7b | none | 96 | 27% (19-37) | 38% (29-48) | 42% (32-52) | 5% (2-12) |
