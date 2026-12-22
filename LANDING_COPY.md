# Landing Page Copy — TokenTrim (by Meterline)

## Hero Headline (7 words — limit: 10)
**Cut your LLM API bill without guessing.**

## Subheadline (24 words — limit: 25)
Describe your workload in plain English or fill the form. See verified downgrade, routing, caching, and batch savings across seven providers—no login required.

## Primary CTA Copy
**Audit my LLM bill (free)**
*(Secondary link: `View sample report` → `/r/sample-support-bot`)*

---

## Social Proof Block *(Mocked for assignment — clearly labeled as mocked)*

> **[MOCKED DATA — replace with real beta quotes before public launch]**
>
> - *"We assumed caching wouldn't matter on support chats. TokenTrim showed we were burning $1,900/mo on frontier tokens for FAQ lookups."* — **R.K., Backend Lead at a Series A SaaS team** *(mocked)*
> - *"Finally a calculator that doesn't multiply batch and caching blindly or invent fake savings when you're already lean."* — **A.M., Solo AI Builder** *(mocked)*
> - *"Shared the public `/r/` link in our `#eng-infra` Slack channel and got approval to migrate nightly classification jobs the same afternoon."* — **S.D., Staff Engineer at a B2B devtool startup** *(mocked)*
>
> **Mocked stat strip:** `4,200+ audits run · $1.8M annualized waste flagged · 7 verified providers` *(mocked)*

---

## FAQ (5 Real Questions)

### 1. Is my data stored?
No login is required to calculate your savings. Draft form entries stay strictly inside your browser's `localStorage` unless you choose to click **Create shareable link** or submit your email. If you save a report, your email, company name, role, and spend band are stored privately in Postgres and **strictly stripped** from public `/r/[id]` URLs and Open Graph preview images.

### 2. How accurate is this?
Every token price, prompt-caching multiplier, minimum prefix floor, and Batch API rule is pulled directly from official provider pricing pages (checked `2026-12-18` and cited in `PRICING_SOURCES.md`). Levers are applied sequentially—downgrade → routing → caching → batch → Meterline 20% committed capacity—so savings are never double-counted. Quality tiers are grounded in public leaderboards (LMArena, Artificial Analysis, SWE-bench Verified), though you should always run a quick eval on your own prompts before switching production traffic.

### 3. Does AI calculate my cost savings?
No. An LLM (Gemini) is used *only* as an optional shortcut to convert a plain-English description into structured form fields, which you review and edit first—every inferred value is flagged with an amber badge. All cost math and model recommendations are 100% deterministic TypeScript code.

### 4. Why would I still use this if my bill is small?
If your potential savings are under `$50/month`, TokenTrim tells you honestly instead of pushing fake numbers. You can optionally sign up for price-drop alerts so we only ping you when a provider materially cuts rates for the models you actually run.

### 5. What does Meterline actually add on top?
Any team can capture the self-serve savings (downgrading models, turning on prompt caching, or moving nightly jobs to Batch APIs) on their own. For larger workloads (`$1,000+/month` in potential savings), Meterline adds an automated routing gateway with fallbacks plus a flat 20% committed-use discount off remaining spend—without forcing you to rebuild your routing code.
