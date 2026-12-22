# Product Metrics — TokenTrim (by Meterline)

TokenTrim is an episodic, high-intent lead-generation tool—most engineering leads audit their LLM bill **once per quarter or after a pricing/volume shift**, not every day. That makes **Daily Active Users (DAU) the wrong metric**; chasing DAU would incentivize spammy popups or artificial daily checks instead of accurate, actionable audits.

---

## North Star Metric
**Qualified High-Savings Leads Captured per Week** *(defined as unique work emails saved on reports showing **>= $1,000/month** in potential savings).*

**Why this North Star:** It directly measures both sides of the product promise: (1) the tool delivered a believable, actionable breakdown large enough that a real team cares, and (2) it generated pipeline Meterline can actually monetize. Raw visitor counts or tiny hobbyist audits (`<$50/mo`) cannot fund Meterline's sales motion.

---

## 3 Input Metrics That Drive the North Star
1. **Landing → Completed Audit Rate** *(target: `>= 25%`)*
   Measures whether cold visitors from X, HN, or newsletters actually finish describing their stack (via plain-English Gemini intake or manual form) and click **Calculate savings**. If this drops, friction in token estimation or AI extraction fallback is killing activation.
2. **Audit → Email Capture Rate (on `>= $1,000/mo` reports)** *(target: `>= 18%`)*
   Measures *trust* in our math and methodology (`PRICING_SOURCES.md`, `MODEL_TIERS.md`, zero double-counting waterfall). Low capture on big savings signals skepticism ("these numbers feel fake") rather than lack of need.
3. **Public Share Rate (`/r/[id]` created per completed audit)** *(target: `>= 15%`)*
   Measures the organic growth loop. Every shared link sent to a co-founder, Slack channel, or X timeline carries the dynamic Open Graph savings card and brings in the next wave of high-intent buyers without paid ads.

---

## What I Would Instrument First (Week 1)
Keep event tracking minimal, privacy-safe, and cookie-free (e.g., PostHog or Plausible + server logs):
1. `intake_submitted` (`method: 'ai' | 'manual'`, `status: 'ok' | 'fallback'`, `error_code`)
2. `audit_calculated` (`line_count`, `cta_tier`, `savings_band`, `had_inferred_fields`)
3. `report_shared` (`report_id`, `channel: 'copy_link' | 'x_intent'`)
4. `lead_saved` (`report_id`, `cta_tier`, `spend_band`, `alert_opt_in`, `email_sent`)

*(Never log raw prompt text or full email addresses in client analytics events.)*

---

## What Number Would Make Me Change Direction
- **If `Audit → Email Capture` on `>= $1,000/mo` reports stays below `5%` after 150 completed audits:** Users don't trust the savings estimate (or don't want to talk to sales). *Pivot:* replace generic benchmark tiers with a **live side-by-side spot-check** (paste 1 real prompt, compare current vs recommended model output live) and/or **OpenAI/Anthropic CSV usage import** so numbers come straight from real invoices instead of manual estimates.
- **If `>= 80%` of audits are `< $50/mo` hobby workloads after 2 weeks:** We're attracting the wrong channel mix (indie tinkers vs B2B teams). *Pivot:* narrow distribution away from generic dev threads toward CTO outbound, FinOps newsletters, and enterprise cost-teardown templates.
