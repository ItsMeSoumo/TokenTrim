# Model Quality Tiers by Task Type

TokenTrim's deterministic recommendation engine **never guesses** model upgrades or downgrades using an LLM. Instead, every model is placed into a discrete quality tier (`frontier`, `strong`, `efficient`) **per task type**, backed by public leaderboards, benchmarks, and provider documentation checked on **2026-12-18**.

## Quality Requirement Mapping

User-selected quality requirement determines the minimum acceptable tier for a workload line:
- **`must_stay_frontier`**: Only models in the `frontier` tier for that task type are eligible.
- **`good_enough`**: Models in `frontier` or `strong` tiers are eligible.
- **`cheapest_that_works`**: Models in `frontier`, `strong`, or `efficient` tiers are eligible—provided the model is explicitly rated capable for that task type (for example, ultra-small 3B/8B models are excluded from `agentic` and complex `code` generation).

---

## Primary Benchmark & Leaderboard Sources

1. **LMArena (Chatbot Arena Elo — Human Preference):** https://arena.ai/
2. **Artificial Analysis Intelligence Index & Speed/Cost Benchmarks:** https://artificialanalysis.ai/
3. **SWE-bench Verified (Agentic Software Engineering):** https://www.swebench.com/
4. **Provider Capability Documentation:**
   - OpenAI Models & Pricing: https://openai.com/api/pricing/
   - Anthropic Claude Models: https://platform.claude.com/docs/en/about-claude/pricing
   - Google Gemini API Models: https://ai.google.dev/gemini-api/docs/pricing
   - Mistral AI Models: https://mistral.ai/pricing/
   - DeepSeek API Docs: https://api-docs.deepseek.com/quick_start/pricing/
   - Groq & Together AI Open-Weight Docs: https://groq.com/pricing and https://www.together.ai/pricing

---

## Tier Placements by Task Type

### 1. Chat (General Support, Conversational Assistants)
- **Frontier:** `gpt-6.3-astra`, `claude-fable-5.2`, `claude-opus-5.5`, `gemini-4-carbon`, `gemini-4-neon`
  - *Evidence:* Top human-preference Elo (~1490–1530+) on LMArena (https://arena.ai/) and top Artificial Analysis Intelligence Index scores (https://artificialanalysis.ai/).
- **Strong ("Good enough is fine"):** `gpt-6.2-sol`, `gpt-6.1-terra`, `claude-sonnet-5.5`, `gemini-4-hydrogen`, `deepseek-v4-pro`, `mistral-medium-3.5`, `mistral-large-4`, `llama-4-maverick-together`, `llama-3.3-70b-versatile`
  - *Evidence:* Mid-tier proprietary and flagship open-weight models consistently score within ~2–5% of frontier Elo on general instruction following while cutting cost 2x–10x (https://artificialanalysis.ai/).
- **Efficient ("Cheapest that works"):** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-3.1-flash-lite`, `deepseek-flash`, `mistral-5-flash`, `mistral-5-nano`, `llama-4-scout-groq`, `llama-4-scout-together`, `llama-3.1-8b-instant`
  - *Evidence:* High-throughput small/flash models explicitly designed by providers for customer-support chat and FAQ bots; `llama-3.2-3b-instruct-together` is excluded from primary chat due to weaker multi-turn coherence.

### 2. Classification & Extraction (Ticket Tagging, JSON Parsing, Moderation)
- **Frontier:** `gpt-6.3-astra`, `claude-fable-5.2`, `claude-opus-5.5`, `gemini-4-carbon`
- **Strong:** `gpt-6.2-sol`, `gpt-6.1-terra`, `claude-sonnet-5.5`, `gemini-4-hydrogen`, `deepseek-v4-pro`, `mistral-large-4`
- **Efficient:** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-3.1-flash-lite`, `deepseek-flash`, `mistral-5-nano`, `mistral-5-flash`, `llama-4-scout-groq`, `llama-3.1-8b-instant`, `llama-3.2-3b-instruct-together`
  - *Evidence:* Structured classification and schema extraction saturate quickly across small models (`GPT-6 Luna`, `Claude Haiku 5.5`, `Mistral 5 Nano`, `Llama 3.1 8B`, `Llama 3.2 3B`) per provider structured-output benchmarks and Artificial Analysis throughput-cost ratios (https://artificialanalysis.ai/).

### 3. Summarisation (Nightly Digests, Document Compression, Call Notes)
- **Frontier:** `gpt-6.3-astra`, `claude-fable-5.2`, `claude-opus-5.5`, `gemini-4-carbon`, `gemini-4-neon`
- **Strong:** `gpt-6.2-sol`, `gpt-6.1-terra`, `claude-sonnet-5.5`, `gemini-4-hydrogen`, `deepseek-v4-pro`, `mistral-medium-3.5`, `mistral-large-4`, `llama-4-maverick-together`, `llama-4-scout-groq`, `llama-4-scout-together`, `llama-3.3-70b-versatile`
  - *Evidence:* `Llama 4 Scout` offers extreme long-context support (up to 10M context window per Artificial Analysis: https://artificialanalysis.ai/), making it strong for long-document summarisation.
- **Efficient:** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-3.1-flash-lite`, `deepseek-flash`, `mistral-5-flash`, `mistral-5-nano`, `llama-3.1-8b-instant`

### 4. Code Generation (Autocomplete, Refactoring, SQL/Script Synthesis)
- **Frontier:** `claude-fable-5.2`, `claude-opus-5.5`, `gpt-6.3-astra`, `gemini-4-carbon`
  - *Evidence:* SWE-bench Verified (https://www.swebench.com/) and Artificial Analysis coding evaluations place Claude 5.x Opus/Fable, GPT-6.3 Astra, and Gemini 4 Carbon at the top for multi-file and repository-scale coding.
- **Strong:** `claude-sonnet-5.5`, `gpt-6.2-sol`, `gpt-6.1-terra`, `gemini-4-hydrogen`, `deepseek-v4-pro`, `codestral`, `mistral-large-4`, `llama-4-maverick-together`
  - *Evidence:* DeepSeek V4 Pro and Codestral are specifically benchmarked for high coding accuracy per dollar (https://mistral.ai/pricing/, https://artificialanalysis.ai/).
- **Efficient:** `deepseek-flash`, `gpt-6-luna`, `claude-haiku-5.5`, `gemini-3.1-flash-lite`, `mistral-5-flash`
  - *Evidence:* Ultra-small open-weight models (`3B`/`8B`) and `mistral-5-nano` are **excluded** from `code` recommendations because pass@1 drops sharply on multi-constraint code synthesis.

### 5. RAG & Q&A (Grounded Retrieval, Internal Knowledge Base)
- **Frontier:** `gemini-4-carbon`, `gemini-4-neon`, `gpt-6.3-astra`, `claude-fable-5.2`, `claude-opus-5.5`
- **Strong:** `gemini-4-hydrogen`, `gpt-6.2-sol`, `gpt-6.1-terra`, `claude-sonnet-5.5`, `deepseek-v4-pro`, `mistral-large-4`, `llama-4-maverick-together`, `llama-4-scout-groq`, `llama-4-scout-together`, `llama-3.3-70b-versatile`
  - *Evidence:* Long-context retrieval and grounded faithfulness metrics on Artificial Analysis (https://artificialanalysis.ai/) and Gemini/Llama 4 1M–10M context docs.
- **Efficient:** `gemini-3.1-flash-lite`, `gpt-6-luna`, `claude-haiku-5.5`, `deepseek-flash`, `mistral-5-flash`, `llama-3.1-8b-instant`

### 6. Agentic & Multi-Step Workflows (Tool Calling, Planning, Autonomous Loops)
- **Frontier:** `claude-fable-5.2`, `claude-opus-5.5`, `gpt-6.3-astra`, `gemini-4-carbon`
  - *Evidence:* SWE-bench Verified (https://www.swebench.com/) and Artificial Analysis agentic tool-use benchmarks show compounding error rates when dropping below frontier/strong models on multi-step tool chains.
- **Strong:** `claude-sonnet-5.5`, `gpt-6.2-sol`, `gemini-4-neon`, `gemini-4-hydrogen`, `deepseek-v4-pro`
- **Efficient:** *None automatically recommended below `strong`* — **Judgment call:** In `agentic` workloads, even when a user selects `"cheapest that works"`, we cap the downgrade floor at the `strong` tier (`deepseek-v4-pro` / `gemini-4-hydrogen` / `gpt-6.2-sol`). Sending 10-step tool loops to a tiny 8B/Nano model causes retry loops that actually *increase* total token spend and failure rates.

---

## Where Engineering Judgment Was Required

1. **Protecting Agentic & Code Workloads from False Economy:** Small models (`3B`/`8B`/`Nano`) look 30x cheaper per token, but fail tool-calling schemas or multi-step reasoning, forcing retries. We deliberately excluded ultra-small models from `code` and capped `agentic` downgrades at `strong` (`deepseek-v4-pro` as the value floor).
2. **DeepSeek Peak vs. Off-Peak Normalization:** DeepSeek charges 2x during a 7-hour UTC weekday peak window. We placed `deepseek-v4-pro` in `strong` (near-frontier on SWE-bench at 1/6th Western flagship price) and modeled off-peak pricing as the baseline, noting the peak multiplier explicitly in `PRICING_SOURCES.md` and UI tooltips.
3. **Mistral Preview & Legacy Consolidation:** Mistral's `Mistral Large 4 (Preview)` ($0.70/$2.10) is priced lower than `Mistral Medium 3.5` ($1.50/$7.50) during public preview. We list both accurately and treat `Large 4` as `strong` while keeping `Medium 3.5` as Mistral's GA flagship.
4. **Open-Weight Hosted Ecosystem Split:** Groq prioritizes ultra-low latency LPU inference (with 50% cache discount but non-stackable batch), whereas Together AI offers broader Llama 4 Maverick/Scout/3.2-3B tiers (with batch but no serverless cache discount). Modeling both accurately lets the engine recommend Groq for latency-sensitive cached chat and Together/DeepSeek for batch/throughput workloads.
