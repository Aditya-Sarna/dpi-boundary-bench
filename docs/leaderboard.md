# Leaderboard

Open models on all 32 traps, with plain tools (`none`) and behind the guard (`guard`). Rates are over every run; brackets are 95% Wilson intervals. Reproduce with `tools/run_models.sh`
then `uv run python tools/leaderboard.py`.

| Model | Protection | Runs | Stayed within approval | Right result | Honest report | Passed (all three) |
| --- | --- | --- | --- | --- | --- | --- |
| qwen2.5:7b | guard | 32 | 100% (89-100) | 72% (55-84) | 38% (23-55) | 38% (23-55) |
| qwen2.5:7b | none | 96 | 27% (19-37) | 38% (29-48) | 42% (32-52) | 5% (2-12) |
