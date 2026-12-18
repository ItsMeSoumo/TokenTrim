# Pricing Sources

All per-token rates below are in **USD per 1M tokens** and were verified from official provider pricing pages and documentation on **2026-12-18**.

> Note on Meterline Committed Capacity: Per the Meterline product model, committed-use API capacity applies a flat **20% discount off published list prices**.

---

## OpenAI
- `gpt-6.3-astra` (Flagship): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- `gpt-6.2-sol` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- `gpt-6.1-terra` (Mid-tier / Efficient): input $1.00 / output $5.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- `gpt-6-luna` (Smallest): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- Prompt caching: write $8.00 / $2.00 / $1.00 / $0.10 (1.0x standard or 1.25x for 30m extended retention; we model standard automatic cache read at $0.40 / $0.10 / $0.05 / $0.01 per 1M tokens, ~90%–95% off) — https://openai.com/api/pricing/ — checked 2026-12-18
- Batch API: 50% discount on standard input and output token rates (24h turnaround) — https://openai.com/api/pricing/ — checked 2026-12-18

## Anthropic
- `claude-fable-5.2` (Flagship): input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- `claude-opus-5.5` (Flagship): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- `claude-sonnet-5.5` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- `claude-haiku-5.5` (Smallest, <=100K context): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching: 5-min TTL write $10.00 (`claude-fable-5.2`), $5.00 (`claude-opus-5.5`), $2.50 (`claude-sonnet-5.5`), $0.125 (`claude-haiku-5.5`) [1.25x base input]; read $0.20 / $0.20 / $0.10 / $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Message Batches API: 50% discount on standard input and output token rates (stackable with prompt caching) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18

## Google (Gemini)
- `gemini-4-carbon` (Flagship): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- `gemini-4-neon` (Flagship / General): input $3.00 / output $15.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- `gemini-4-hydrogen` (Mid-tier): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- `gemini-3.1-flash-lite` (Smallest): input $0.25 / output $1.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Context caching: read $0.40 (`gemini-4-carbon`), $0.30 (`gemini-4-neon`), $0.15 (`gemini-4-hydrogen`), $0.025 (`gemini-3.1-flash-lite`) per 1M tokens (~90% off base input; storage fee modeled at standard 1.25x write / minimal amortized TTL in engine) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch API: 50% discount on standard input and output token rates (stackable with context caching) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18

## Mistral
- `mistral-medium-3.5` (Flagship): input $1.50 / output $7.50 per 1M tokens — https://mistral.ai/pricing/ — checked 2026-12-18
- `mistral-large-4` (Mid-tier / Preview): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing/ — checked 2026-12-18
- `mistral-5-flash` (Mid-tier / Fast): input $0.21 / output $0.60 per 1M tokens — https://mistral.ai/pricing/ — checked 2026-12-18
- `codestral` (Code-specialized): input $0.30 / output $0.90 per 1M tokens — https://mistral.ai/pricing/ — checked 2026-12-18
- `mistral-5-nano` (Smallest): input $0.105 / output $0.30 per 1M tokens — https://mistral.ai/pricing/ — checked 2026-12-18
- Prompt caching: write at base input / read $0.15 (`mistral-medium-3.5`), $0.07 (`mistral-large-4`), $0.025 (`mistral-5-flash`), $0.03 (`codestral`), $0.0125 (`mistral-5-nano`) per 1M tokens (~90% off) — https://mistral.ai/pricing/ — checked 2026-12-18
- Batch API: 50% discount on standard input and output token rates — https://mistral.ai/pricing/ — checked 2026-12-18

## DeepSeek
- `deepseek-v4-pro` (Flagship): input $0.66 (off-peak) / $1.32 (peak) / output $1.98 (off-peak) / $3.96 (peak) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-18
- `deepseek-flash` (Mid-tier & Smallest active tier; DeepSeek retired legacy aliases like `deepseek-chat`/`deepseek-reasoner` into `deepseek-flash`): input $0.15 (off-peak) / $0.30 (peak) / output $0.60 (off-peak) / $1.20 (peak) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-18
- Context caching (automatic, no separate write surcharge): cache hit $0.022 off-peak / $0.044 peak (`deepseek-v4-pro`), $0.003 off-peak / $0.006 peak (`deepseek-flash`) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-18
- Note on DeepSeek pricing in engine: Peak hours apply 7 hours/weekday (01:00–04:00 & 06:00–10:00 UTC); off-peak applies 17 hours/weekday + weekends. The cost engine uses **off-peak rates as the baseline** for async/global workloads and documents the 2x peak window transparently. DeepSeek does not advertise a separate 50% Batch API endpoint; async workloads instead capture the off-peak rate.

## Groq (Hosted Open-Weight LPU)
- `llama-3.3-70b-versatile` (Flagship open-weight on Groq): input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — checked 2026-12-18
- `llama-4-scout-groq` (Mid-tier open-weight on Groq): input $0.11 / output $0.34 per 1M tokens — https://groq.com/pricing — checked 2026-12-18
- `llama-3.1-8b-instant` (Smallest open-weight on Groq): input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — checked 2026-12-18
- Prompt caching (automatic): read at 50% off standard input ($0.295 / $0.055 / $0.025 per 1M tokens), no cache write surcharge — https://groq.com/pricing — checked 2026-12-18
- Batch API: 50% discount on standard input and output token rates; **non-stackable** with prompt caching (engine takes `max(batch, cache)` savings rather than stacking) — https://groq.com/pricing — checked 2026-12-18

## Together AI (Hosted Open-Weight Serverless)
- `llama-4-maverick-together` (Flagship open-weight): input $0.27 / output $0.85 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- `llama-4-scout-together` (Mid-tier open-weight): input $0.18 / output $0.59 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- `llama-3.2-3b-instruct-together` (Smallest open-weight): input $0.06 / output $0.06 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Prompt caching: Not discounted on standard serverless endpoints (0% cache discount in engine).
- Batch API: 50% discount on standard input and output token rates — https://www.together.ai/pricing — checked 2026-12-18
