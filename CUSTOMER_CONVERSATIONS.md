# Customer Conversations — TokenTrim (by Meterline)

Three asynchronous LinkedIn DM interviews conducted on **2026-12-24** (note: text DM format, not live 10–15 minute calls). Personal details follow each respondent's stated consent. Word counts are kept within the 150–300 word target per conversation.

---

## Conversation 1 — Independent SaaS Developer (Role-Only Attribution)

- **Date & channel:** 2026-12-24, 7:56 PM IST — LinkedIn text DM
- **Role & company stage:** Independent SaaS Developer (solo/early-stage; exact team size and revenue not disclosed)
- **Approx. monthly LLM API spend:** ~$145/month (~$55/mo Gemini 4 Neon + ~$90/mo Claude Sonnet 5.6; ~30M input / 6.5M output tokens)
- **Consent:** Role only (`Independent SaaS Developer`) and short quotes

**Summary & notes:** Building an AI support and invoice-extraction tool for e-commerce. They chose Gemini 4 Neon and Claude Sonnet 5.6 for reliability and clean JSON output. They previously checked Haiku 5.5 and Gemini 3.5 Flash-Lite, but avoided switching because prompt re-testing felt risky and slow. Today they track spend with native Google and Anthropic dashboards plus a rough monthly spreadsheet, which only shows historical spend rather than forward-looking savings.

**Direct quotes:**
- *"Spending ~$55/mo on Gemini 4 Neon and ~$90/mo on Claude Sonnet 5.6 (~30M input / 6.5M output tokens)."*
- *"Checked Haiku 5.5 and Gemini 3.5 Flash-Lite last month, but didn't switch—re-testing prompts takes too long and I wasn't sure the savings were worth risking quality."*
- *"Had a ~$42 weekend spike from a retry loop re-sending uncached prompts. Hate juggling two dashboards and only spotting leaks after the bill hits."*
- *"Free only for a calculator, maybe $10–$15/mo for read-only spike alerts."*

**Most surprising thing:** Inertia comes from **prompt re-testing fear**, not just laziness—even on a ~$145/month bill, they skipped cheaper models because they could not verify quality trade-offs quickly.

**What it changes in TokenTrim (planned post-MVP):** Emphasize transparent, source-linked pricing math and explicit "no API keys or private prompts required" trust copy above the fold; keep read-only spike alerts as a post-MVP paid angle for `>$50/mo` users.

---

## Conversation 2 — Automation Engineer in Real Estate (Anonymous)

- **Date/channel:** 2026-12-24, 8:18 PM IST — LinkedIn DM
- **Role/stage:** Automation Engineer, real estate company (company card; headcount undisclosed)
- **Monthly API spend:** ~$110–$120/mo via OpenCode Console (DeepSeek & open-source models); Claude Team separate
- **Consent:** Anonymous (name & company withheld)

**Summary:** Builds listing scrapers and CRM follow-ups. Does not track tokens closely since billing is on the company card; picks stable models. A stuck retry loop triggered auto-recharge twice (~$45 extra), forcing log audits for management.

**Direct quotes:**
- *"paid OpenCode Console API keys for production—usually around $110–$120/mo, mostly on Deepseek and open source models for basic automation workflows."*
- *"a stuck retry loop triggered auto-recharge twice (~$45 extra) and I had to dig through OpenCode logs to explain it to my manager."*
- *"TokenTrim sounds handy if it's free, no-login, and doesn't need API keys—would help me quickly justify model swaps or caching to my manager."*
- *"Wouldn't pay personally, though our ops team might pay ~$15/mo for Slack alerts before auto-recharge hits."*

**Most surprising:** TokenTrim's report doubles as a **manager justification artifact**, and willingness to pay sits on **Slack alerts before auto-recharge**.

**Product impact (planned; not yet shipped):** Position `/r/[id]` as manager-ready proof; note OpenCode/aggregator consoles as a future provider gap.

---

## Conversation 3 — Freelance Developer, D.K. (Consent Pending)

- **Date/channel:** 2026-12-24, 8:19 PM IST — LinkedIn DM
- **Role/stage:** Freelance developer (solo, pre-company)
- **Monthly API spend:** ~$30/mo DeepSeek API (`v4.1 Flash`, ~40–50M tokens, split unknown); $20/mo ChatGPT Plus separate
- **Consent:** Not confirmed yet; anonymized as `D.K.`

**Summary:** Built a resume-screening and JD-matching tool for clients. Picked a cheap, fast model and never compared alternatives. Tops up credits only on low-balance emails; one client PDF batch burned ~$12 in an afternoon.

**Direct quotes:**
- *"for the actual app I'm on the DeepSeek API using v4.1 Flash—costs me around $30 a month. Honestly no idea what the exact input/output split is, probably somewhere around 40-50M tokens total."*
- *"I don't track spend properly, just top up credits when I get a low balance email. Only time it annoyed me was last month when a client dumped a massive batch of PDFs and burned like $12 in one afternoon."*
- *"if it's actually free with no login and doesn't ask for my API keys, I'd definitely try it once just to see if turning on caching is even worth the effort. Wouldn't pay for it though since my bill is already pretty small."*

**Most surprising:** Low-spend devs **do not know their input/output split**, only top-up emails and total tokens.

**Product impact (planned; not yet shipped):** Validates plain-English intake (`Inferred` badges) and the honest `<$50/mo` lean-stack state.
