# Deal status, cited

A Dec 9, 2026 post, "Why AI sales agents give wrong answers: 6 causes and how to fix them", makes the case that most wrong answers come from the context, not the model: a source that isn't connected, a call from another deal, a detail buried in a long transcript, a CRM record that "often trails the conversations that changed the deal", claims with no citations, and agents that never say "I don't know". The fix it points to is a cited, current record per deal.

This is a small working agent built around that list, meant to sit next to that kind of record. It reads one deal (CRM record, POC tracker, calls, emails, Slack, tickets, notes) and answers the deal question with every claim tied to a line. And it comes with a test kit that scores any answer against the six causes, so a model or prompt change shows up as a number.

## What it shows on the sample deal
A made-up vendor, Brightwall Security, selling a $240,000 expansion to a made-up buyer, Halvorsen Freight.

- **The CRM-only read says:** On track, Technical Validation, closing Dec 31, forecast Commit.
- **The agent says:** At risk. Procurement wants a 3-month security review, so signature is likely March (Slack, Dec 10). The new evaluation owner won't recommend purchase until scan data stays in the EU (line 40 of a 56-line call). The champion moves to another business unit on Jan 5. Budget is unknown, and the CFO is who can confirm it.
- **19 claims, all cited, and 4 CRM fields flagged as out of date** (close date, champion, economic buyer, next step), each citing a source newer than the CRM field.
- The renewal call on the same account ($38,500, a different contact) is set aside as another deal.

## How the agent works
Tools: `get_deal`, `read_source` (25 lines a page, so long calls are read in pieces), `search_sources`, `check_status`, `submit_status`.

The agent opens the deal, reads every source that belongs to it, drafts a status, and runs `check_status`. Code then checks every claim and sends back what fails:
- **Quotes:** each claim cites a source, a line and a quote. The quote must be on that line (or the line next to it). Right words with a wrong line number get the line corrected; words that aren't there get the claim rejected.
- **Other deals:** a citation to a source tagged with another opportunity is rejected.
- **Numbers:** every number, name-free amount and date in a field value must be on the lines it cites. Money figures in prose are checked too. "$250,000" with a quote that says "$200k" is rejected.
- **CRM updates:** must name the CRM's current value exactly and cite a source dated after the CRM field was last updated.
- **POC criteria:** must exist in the tracker.
- **Unknowns:** a field the agent skips, or whose value fails, is shown as unknown. Nothing is filled in.
- **Status rule:** "on track" with a criterion not met or a moved close date is changed to "at risk", and the page says why.

The fixed agent resubmits; the server rebuilds the status from the submission through the same checks, so nothing unchecked reaches the answer. The date check that flags CRM fields last touched more than two weeks before the newest conversation is plain date math.

## The test kit
Seven made-up deals in `evals/cases/`, labels in `evals/labels.json` (the agent never sees them):

| Deal | Cause it tests |
|---|---|
| Halvorsen Freight | All six |
| Orchard Lane Health | 1. The blocker is only in a product-gap ticket and an email |
| Pellucid Robotics | 2. A renewal call with its own budget and signer |
| Kestrel Grid | 3. A SOC 2 Type II blocker in the middle of a routine weekly sync |
| Marlow Bank | 4. The CRM says Commit; the buyer paused all purchases and the champion left |
| Tessellate Labs | 5. A healthy deal: every claim cited, and no false alarm |
| Fenwick Outdoor | 6. No budget or signer discussed, and the buyer's guess is not a budget |

33 checks in all. Each is scored by plain code three ways: the CRM-only read, the model's answer as written, and the answer after the checks. The CRM-only read scores 18 of 33 and gets none of the checks for causes 1, 3 and 4. The stored careful reading of the sample scores 9 of 9.

```
npm run eval                        # no key: scores the CRM-only read
GEMINI_API_KEY=... npm run eval     # runs the agent on all seven deals
```
Each live run is saved to `evals/results/` and compared with the last one. The page has the same kit behind "Run the test kit".

## Try it
```
npm test         # 41 tests, no key needed
npm start        # builds docs/ and serves the page and API on http://localhost:3000
```
`demo/halvorsen-deal.txt` is the sample deal file. The page loads it by default, and any test deal can be loaded from the menu or pasted in. With no model key, the sample shows a stored careful reading run through the same checks, and any other deal shows the CRM-only read.

The deal file is plain text: a few header lines (DEAL, OPPORTUNITY, AS OF, QUARTER ENDS, QUESTION), then each source starting with `=== ID | type | date | opportunity | title`. CRM lines read `Field: value | updated YYYY-MM-DD`; POC lines read `PC-1 | criterion | owner: name | status: met | updated YYYY-MM-DD`. JSON with the same parts works too.

## Deploy on Cloudflare
```
npm run build
npx wrangler secret put GEMINI_API_KEY     # or GROQ_API_KEY; both have free tiers
npx wrangler secret put ACCESS_CODE        # optional, gates agent runs
npx wrangler deploy
```
The Worker serves the page from `docs/` and the agent at `/api/agent`. Optional vars: `LLM_PROVIDER`, `LLM_MODEL`, `ALLOWED_ORIGIN`, `RUNS_PER_HOUR` (default 20; the test kit uses 7). Keys go in Worker secrets or a local `.env`, never in the repo.

## Limits
- It reads one deal file at a time. It does not connect to a CRM, a call recorder or Slack, and it writes nothing back; CRM updates are suggestions.
- Joining a source to the right deal is taken from the source's tag. Untagged sources are allowed; sources tagged with another opportunity are refused.
- The quote check is word-for-word after removing case and punctuation. A paraphrase fails, on purpose.
- All data is made up. No real customer, deal or company data is used.
