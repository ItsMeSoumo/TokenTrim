# Go-To-Market Plan — TokenTrim (by Meterline)

## Exact Target User
**Head of Engineering, CTO, or Lead Backend Engineer at a Seed to Series B B2B SaaS company (10–80 employees)** that shipped AI features (support copilots, document extraction, ticket routing, or RAG search) in the last 6–18 months and spends **$3,000–$40,000/month** across OpenAI, Anthropic, or Gemini APIs. They own infra margin directly and lack a dedicated FinOps engineer.

## The Trigger Moment
Two triggers drive immediate intent:
1. A monthly cloud/API invoice spikes past budget before a board update or CFO check-in (e.g., usage doubled after a customer launch).
2. A frontier lab ships a cheaper mid-tier model and the CTO asks in Slack, *"Can we stop sending ticket tagging to our most expensive model?"*

They search Google/Perplexity/HN for queries like *"LLM API cost calculator"*, *"OpenAI vs DeepSeek prompt caching cost"*, *"reduce Anthropic bill"*, and *"batch API 50% discount calculator"*.

## Where They Spend Time Online
- **Communities:** Hacker News (`Show HN`), `r/LocalLLaMA`, `r/LLMDevs`, Indie Hackers, and LangChain/LlamaIndex/AI Engineer Discord servers.
- **Newsletters:** *Latent Space*, *TLDR AI*, *Pointer.io*, *The Pragmatic Engineer*, and *Ben's Bites*.
- **X (Twitter) lists:** Builders sharing real API bills, token-optimization threads, and FinOps teardowns (e.g., engineers behind Vercel AI SDK, OpenRouter, Langfuse, Helicone).

## First 100 Users in 30 Days (Zero Paid Budget)
1. **Days 1–7 — Public Teardowns (target: 35 users):** Run TokenTrim on 5 anonymized real-world architectures (e.g., "40k support chats + 200k nightly tags") and post crisp X threads + LinkedIn carousels showing the **non-double-counted waterfall** and the dynamic OG card. Link directly to `/r/<sample-id>`.
2. **Days 8–14 — Show HN & Niche Subreddits (target: 40 users):** Launch `Show HN: TokenTrim – Free LLM cost optimizer (no login, zero AI in the math)`. Lead with engineering honesty (how Groq's non-stackable batch and Anthropic's `1.25x` cache write multiplier change real savings, plus the `<$50/mo` "already lean" mode). Cross-post tailored breakdowns to `r/LLMDevs` and AI Engineer Discord `#cost-optimization` channels.
3. **Days 15–22 — Founder & Alumni Outbound (target: 15 users):** Send 40 short, personalized DMs/emails to Seed/Series A CTOs complaining publicly about OpenAI/Anthropic bills—linking a *pre-filled* TokenTrim sample matching their stack.
4. **Days 23–30 — Newsletter Seeding (target: 10+ users):** Pitch the free tool + live `PRICING_SOURCES.md` methodology table to *TLDR AI*, *Latent Space*, and *Pointer.io* curators as a practical weekend utility for engineering leads.

## One Unfair Distribution Channel Only Meterline Could Use
**Meterline Gateway Telemetry & Prospect Billing Audits.** As a routing gateway and committed-capacity reseller, Meterline sees aggregate real-world token ratios (prefix repeat rate, input/output skew, latency sensitivity) and existing sales-pipeline leads who ask for custom pricing. Every sales rep can attach a **custom TokenTrim `/r/[id]` link** inside outbound proposals and monthly customer QBR emails—and existing Meterline customers can share anonymized *"We cut our AI bill by 68%"* `/r/[id]` links with peers, turning active usage into viral, credible referrals no standalone calculator can replicate.

## What Good Week-1 Numbers Look Like
- **300–500** unique cold visitors (mainly HN + X teardown threads)
- **80–120** completed audits (`~25–30%` visitor → calculate completion)
- **15–25** public `/r/[id]` links created (`~15–20%` share loop trigger)
- **10–18** emails captured post-results (`~12–15%` audit → email)
- **2–4** high-savings (`>$1,000/mo`) qualified calls booked with Meterline
