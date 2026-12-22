# Unit Economics — TokenTrim (by Meterline)

All figures below are explicit planning assumptions for a B2B committed-use LLM capacity and routing-gateway business. Numbers are rounded for clarity and structured so each assumption can be stress-tested against live funnel data.

---

## 1. Value of a Converted Customer (LTV)
Meterline sells discounted committed-use capacity (20% off list price) plus a managed routing gateway.

- **Average paying customer monthly LLM spend (through Meterline):** **$8,000/month** (`$96,000/yr` gross API volume billed after discount, targeted at Seed–Series B teams whose self-serve audit showed `>$1,000/mo` potential savings).
- **Gross margin assumption:** **22% blended gross margin** (15% wholesale/committed-capacity spread negotiated with providers + 7% net value from smart routing arbitrage and gateway SaaS fee).
- **Gross profit (Meterline revenue margin) per customer:**
  - `$8,000/mo × 22% = $1,760/mo` = **`$21,120/year` gross profit**
- **Average contract retention:** **24 months** (moderate B2B infra stickiness; switching gateways carries engineering friction).
- **Customer LTV (gross-profit basis):**
  - `$1,760 × 24 = $42,240 LTV` *(conservative target: keep fully loaded CAC < `$4,200` for `>= 10:1` LTV:CAC, or `< $10,500` for `4:1`)*

*(Note: If measuring **net ARR** at a 20% gateway take-rate / SaaS-style gross profit equivalent, `$21,120/yr` equals `$21.1k` annual net margin contribution; on **gross contracted revenue / platform fee** billed to customers, average ACV at `$8,000/mo` committed bill is `$96k` gross, or **`$10,000–$20,000/yr` net Meterline ARR** if Meterline bills a flat gateway fee plus spread. Below we use **`$18,000` net ARR per customer** for the `$1M ARR` model so we don't inflate top-line ARR with pass-through provider COGS.)*

---

## 2. CAC by GTM Channel (Including Founder/Eng Time)
Assume founder/engineering time is valued at **$75/hour** plus tooling (`$50/mo` hosting/email/LLM cap).

| Channel | Effort / Cost per 30 days | Est. Paying Customers | Blended CAC |
| --- | --- | --- | --- |
| Public teardown threads (X/LinkedIn) | 12 hrs (`$900`) + `$50` tools | 0.4 / mo (1 per 2.5 mo) | **~$2,375** |
| Show HN / Reddit / Discord launches | 10 hrs (`$750`) + `$25` | 0.5 / mo | **~$1,550** |
| Targeted CTO outbound w/ `/r/` links | 15 hrs (`$1,125`) + `$25` | 0.6 / mo | **~$1,917** |
| Meterline customer QBR / referral loop | 2 hrs (`$150` amortized) | 0.5 / mo | **~$300** |

*Even with a 25-minute AE/SE sales call added (~`$150` cost per booked call × 4 calls per close = `$600` sales cost), total fully loaded CAC stays around **$900–$2,975**—well below our `$42,240` LTV (payback under 2 months).*

---

## 3. Required Funnel Conversion Rates to Be Profitable
At `$2,500` target blended CAC (including founder time and sales calls) and `$1,760/mo` gross profit:

- **Report → Email capture:** `12%` (100 completed reports → 12 emails)
- **Email → High-savings qualified (`>$1k/mo`) call booked:** `25%` (12 emails → 3 calls)
- **Call booked → Paying customer:** `33%` (3 calls → 1 paying customer)
- **End-to-end (Completed report → Paid customer):** `12% × 25% × 33%` = **`~1.0%`**

At **`1.0%` end-to-end conversion**, TokenTrim only needs **`100` completed audits** to yield 1 paying customer worth `$42,240` LTV. Even if conversion drops 3x worse (**`0.33%`**, i.e., 300 audits per customer), acquisition stays strongly profitable because marginal hosting + Gemini intake cost is `< $0.01/audit`.

---

## 4. What Must Be True to Drive $1M Net ARR in 18 Months
- **Target net ARR:** `$1,000,000`
- **Net ARR per customer (after pass-through LLM costs):** **`$18,000/yr`** (`$1,500/mo`)
- **Active paying customers needed:** `$1,000,000 / $18,000 ≈` **`56` active customers** (assuming ~10% annual logo churn, acquire **~62 customers** over 18 months, averaging **~3.4 new customers/month**).
- **Required audit volume at `1.0%` conversion:** `6,200` completed audits over 18 months = **`~345` completed audits/month (~12/day)**!

**Three things that must be true:**
1. At least **25% of completed audits** represent teams spending `>= $3k/mo` (hobbyists must not dominate organic traffic).
2. **Dynamic `/r/[id]` sharing** drives a viral factor >= `0.25` (each 4 shared audits bring 1 new engineer) so organic volume compounds past launch week.
3. Meterline maintains **>= 99.9% gateway reliability** and proves real-world eval parity so booked calls actually convert at ~`33%`.
