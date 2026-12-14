# LinkedIn Content Audit - Abdullah Bin Asim

```text
AUDIT  |  4 partial posts (20 total activity items over 9 months)  |  Data snapshot: 7 Dec 2026
Confidence: LOW (partial data only; ./linkedin/log.md is empty and no LinkedIn CSV export is present)
```

## 1. Sources Checked

- `./linkedin/log.md` - exists, 0 bytes (no logged posts or hook formula numbers yet).
- `inputs/my-posts.txt` - TODO placeholder only (no pasted posts or analytics).
- `inputs/profile.txt` - contains account-level 7-day analytics (`47 profile views`, `9 post impressions`, `14 search appearances`), follower counts (`1,754` on Top Card / `2,022` on Activity header), and partial reaction/comment counts for 4 own posts out of 20 total activity items over the last 9 months.

No impressions, reposts, saves, or send counts were fabricated. Every missing number is marked `N/A`.

---

## 2. Metrics & Working

Formulas per `li-audit`:
- **Engagement rate** = `(reactions + comments + reposts) / impressions`
- **Comment ratio** = `comments / reactions`
- **Reach multiple** = `impressions / follower count`
- **Save/send rate** = `(saves + sends) / impressions` (if available)

### Account-Level 7-Day Baseline (from `inputs/profile.txt`)
- **7-day post impressions:** `9`
- **Follower count:** `1,754` (Top Card) / `2,022` (Activity header)
- **7-day reach multiple:** `9 / 1,754 = 0.0051x` (or `9 / 2,022 = 0.0045x`)
- **Read:** Near-zero recent distribution because posting has been irregular (only a few posts per month, mostly announcements and reposts).

### Post-Level Metrics Table (All 4 Posts With Recorded Counts)

| Rank (by known engagement) | Post (from `inputs/profile.txt`) | Format / Type | Hook Formula (`log.md`) | Impressions | Reactions | Comments | Reposts | Engagement Rate | Comment Ratio (`comments / reactions`) | Reach Multiple |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | AWS Certified Generative AI Professional announcement (tagged ExpertsCloud, Nadir Hussain, Stephane Maarek, Frank Kane, Jon Bonso) | Text / Cert milestone | Not logged | N/A | 51 | 10 | N/A | N/A (needs impressions) | **19.6%** (`10 / 51`) | N/A (needs impressions) |
| 2 | Claude Certified Architect - Foundations announcement (tagged Nadir Hussain, ExpertsCloud, Waqas Ajaz, Hassan Siddique) | Text / Cert milestone | Not logged | N/A | 16 | 4 | N/A | N/A (needs impressions) | **25.0%** (`4 / 16`) | N/A (needs impressions) |
| 3 | SOFTEC 2026 / Noor FYP post | Text / Build milestone | Not logged | N/A | 14 | N/A | N/A | N/A (needs impressions) | N/A (comments not recorded) | N/A (needs impressions) |
| 4 | Claude Code framework post ("The biggest mistake in Claude Code? Rushing to build before structuring...") | Text / Teach | Not logged | N/A | 4 | 1 | N/A | N/A (needs impressions) | **25.0%** (`1 / 4`, tiny sample) | N/A (needs impressions) |

*Other own posts mentioned in `inputs/profile.txt` with no counts recorded:* OpenAI Technical Accredited, ChatGPT Deployment, ChatGPT Solutions Architect, SAP on AWS course post, Claude API video post.

---

## 3. Top 5 vs Bottom 5 Pattern Check

**Status: BLOCKED FOR FULL TOP 5 VS BOTTOM 5.**
There are only **4** posts with partial numbers in the workspace, and **0** posts with impression counts. Per `li-audit`, you can see a real pattern at 30 posts, not 4. Treating 4 partial rows as a full Top 5 vs Bottom 5 proof would be inventing signal.

### What the Available Data Tentatively Shows (Low Confidence, n = 4)

1. **Tagged milestone posts carry all current volume (mean 27.0 reactions across 3 milestone posts vs 4 reactions on 1 teaching post; n = 4).**
   - Evidence: AWS GenAI Pro (`51 reactions, 10 comments`), Claude Certified Architect (`16 reactions, 4 comments`), and SOFTEC 2026 / Noor (`14 reactions`) all beat the standalone Claude Code post (`4 reactions, 1 comment`).
   - Caveat: Cert announcements trigger congratulatory reactions from tagged teammates and educators, not necessarily buyer or developer leads.

2. **Comment ratio is healthy where recorded (`19.6%` to `25.0%`), but likely inflated by "Congrats!" replies on cert posts.**
   - Evidence: `10 / 51 = 19.6%` on AWS GenAI Pro and `4 / 16 = 25.0%` on Claude Certified Architect. Without the actual comment text, we cannot split substantive comments from one-word congrats.

3. **The single teaching post underperformed (`4 reactions, 1 comment`) on a weak question opener.**
   - Evidence: `"The biggest mistake in Claude Code? Rushing to build before structuring..."` opens with a rhetorical question and gives no concrete artifact or number in line 1.
   - Actionable test: Re-run the Claude Code 4-File System as a direct-value post (`#21 Direct Value`) that names the 4 files up front, then compare against this baseline.

4. **Reposts and irregular cadence are starving account reach (`9 impressions` in the last 7 days across `1,754` to `2,022` followers).**
   - Evidence: 20 total items across 9 months (~2.2 items/month including reposts), with no consistent Proof / Opinion / Teach series.

5. **Day/time and first-hour reply effects cannot be measured yet.**
   - Evidence: Timestamps and first-hour reply logs are not in `inputs/profile.txt` or `./linkedin/log.md`.

---

## 4. Handoff to `li-plan`

- **STOP:** Relying on certification announcements and bare reposts as your main feed activity.
- **DO MORE:** Ship a steady 4x/week mix (Proof, Opinion, Teach, Offer/Story) built around concrete architectures (AWS Bedrock, Lambda, n8n, RAG, Claude Code) with specific first lines instead of rhetorical question openers.
- **TRACK STARTING THIS WEEK:** Log every published post in `./linkedin/log.md` using the table below so your next audit has real hook-level evidence.

### How to Unlock a Full 30-Post Audit Next Time
1. In LinkedIn, go to **Analytics -> Content -> Export** (choose the last 90 or 365 days) and save the CSV into `inputs/linkedin-analytics.csv`.
2. Log each new post in `./linkedin/log.md`:

```markdown
| Date | Post Title / Hook | Type | Hook # | Format | Impressions | Reactions | Comments | Reposts | Replied in 1st Hr? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
```

Published: false
