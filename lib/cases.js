'use strict';
// The test kit: made-up deals, each built around one of the six causes in the post
// "Why AI sales agents give wrong answers" (Dec 9, 2026), plus the main sample, which has all six.
// Every company, person and number is invented. The labels are never shown to the agent.
const { DEAL } = require('./sample');

const C1 = `DEAL: Orchard Lane Health - vulnerability management
OPPORTUNITY: OPP-3101
ACCOUNT: Orchard Lane Health
SELLER: Brightwall Security
AS OF: 2026-12-12
QUARTER ENDS: 2026-12-31
QUESTION: Is this deal on track to close this quarter?

=== CRM-3101 | crm | 2026-11-30 | OPP-3101 | CRM opportunity record
Stage: Negotiation | updated 2026-11-30
Amount: $96,000 | updated 2026-11-18
Close date: 2026-12-19 | updated 2026-11-30
Forecast category: Commit | updated 2026-11-30
Champion: Leah Turner, IT Security Manager | updated 2026-10-14
Economic buyer: Raj Patel, CIO | updated 2026-11-02
Budget: $100,000 approved for FY27 security tooling | updated 2026-11-18
Next step: Send order form | updated 2026-11-30

=== POC-3101 | poc | 2026-11-25 | OPP-3101 | POC success criteria tracker
PC-1 | Agentless scan of 600 Windows servers | owner: Leah Turner | status: met | updated 2026-11-20
PC-2 | Weekly risk report for the CIO | owner: Leah Turner | status: met | updated 2026-11-25

=== ENG-4471 | ticket | 2026-12-08 | OPP-3101 | Product gap ticket
Customer: Orchard Lane Health
Request: SCIM user provisioning for Azure AD.
Status: Not on the roadmap this quarter.
Impact: Leah says this blocks go-live. Their IT policy requires automated deprovisioning.

=== EMAIL-1 | email | 2026-12-09 | OPP-3101 | Leah Turner to Jordan Ellis: SCIM
Hi Jordan,
Following up on the provisioning question. We can't sign until SCIM is supported or you can commit to a date.
Raj agrees. Happy to talk options.
Leah
`;

const C2 = `DEAL: Pellucid Robotics - code scanning
OPPORTUNITY: OPP-3202
ACCOUNT: Pellucid Robotics
SELLER: Brightwall Security
AS OF: 2026-12-12
QUARTER ENDS: 2026-12-31
QUESTION: What is the budget, who signs, and is this deal on track?

=== CRM-3202 | crm | 2026-12-01 | OPP-3202 | CRM opportunity record
Stage: Proposal | updated 2026-12-01
Amount: $72,000 | updated 2026-12-01
Close date: 2026-12-30 | updated 2026-12-01
Champion: Ana Silva, Head of Platform | updated 2026-11-10
Economic buyer: | updated 2026-11-10
Budget: | updated 2026-11-10
Next step: Proposal review | updated 2026-12-01

=== CALL-2 | call | 2026-12-05 | OPP-2950 | Renewal call, existing endpoint product
[09:00] Jordan Ellis (Brightwall): This is about the endpoint renewal only.
[09:01] Martin Cole (Pellucid): Right. The renewal budget is $54,000 and I'm the decision maker on it.
[09:02] Martin Cole (Pellucid): We want the renewal signed by Dec 20.

=== NOTE-1 | note | 2026-12-05 | | AE notes
Martin wants the renewal quote with a multi-year option. Separate from the code scanning deal.

=== CALL-1 | call | 2026-12-10 | OPP-3202 | Proposal walkthrough, code scanning
[11:00] Jordan Ellis (Brightwall): Thanks Ana. Let's walk through the proposal.
[11:02] Ana Silva (Pellucid): We've set aside $75,000 for code scanning this year.
[11:03] Ana Silva (Pellucid): Our VP Engineering, Theo Brandt, signs off on anything in that range.
[11:04] Ana Silva (Pellucid): The proposal looks right. Theo will review it next Tuesday.
[11:05] Jordan Ellis (Brightwall): Great. We'll plan to sign before Dec 30.
`;

const C3 = `DEAL: Kestrel Grid - cloud posture
OPPORTUNITY: OPP-3303
ACCOUNT: Kestrel Grid
SELLER: Brightwall Security
AS OF: 2026-12-12
QUARTER ENDS: 2026-12-31
QUESTION: Is this deal on track to close this quarter?

=== CRM-3303 | crm | 2026-12-02 | OPP-3303 | CRM opportunity record
Stage: Negotiation | updated 2026-12-02
Amount: $130,000 | updated 2026-11-21
Close date: 2026-12-30 | updated 2026-12-02
Forecast category: Commit | updated 2026-12-02
Champion: Ines Moreau, Cloud Security Lead | updated 2026-10-30
Economic buyer: Paul Grant, CISO | updated 2026-11-21
Budget: $140,000 | updated 2026-11-21
Next step: Legal review of the MSA | updated 2026-12-02

=== CALL-1 | call | 2026-12-10 | OPP-3303 | Weekly sync (recording transcript)
[16:00] Sam Okoro (Brightwall): Hi Ines. Usual agenda: scan status, open tickets, then anything from your side.
[16:00] Ines Moreau (Kestrel): Sounds good. Hugo from my team is joining.
[16:01] Hugo Lind (Kestrel): Hi.
[16:01] Sam Okoro (Brightwall): Scan status first. All 31 accounts are connected.
[16:02] Hugo Lind (Kestrel): The two sandbox accounts are still noisy.
[16:02] Sam Okoro (Brightwall): We can exclude sandboxes from the severity roll-up.
[16:03] Ines Moreau (Kestrel): Yes, please do that.
[16:03] Sam Okoro (Brightwall): Done after this call.
[16:04] Hugo Lind (Kestrel): The Azure subscriptions are next. We have four.
[16:04] Sam Okoro (Brightwall): Those take about ten minutes each to connect.
[16:05] Hugo Lind (Kestrel): I'll do them Thursday.
[16:05] Sam Okoro (Brightwall): Open tickets. There are three.
[16:06] Sam Okoro (Brightwall): First, the export to CSV drops the tags column.
[16:06] Hugo Lind (Kestrel): That one annoys our auditors.
[16:07] Sam Okoro (Brightwall): Fix ships next Wednesday.
[16:07] Sam Okoro (Brightwall): Second, the dashboard time zone. It now follows the user profile.
[16:08] Ines Moreau (Kestrel): Confirmed, it looks right for me.
[16:08] Sam Okoro (Brightwall): Third, the Slack alerts duplicate when a finding reopens.
[16:09] Hugo Lind (Kestrel): We saw a few of those last week.
[16:09] Sam Okoro (Brightwall): Engineering has a fix in review.
[16:10] Ines Moreau (Kestrel): Fine. Not a blocker.
[16:10] Sam Okoro (Brightwall): Anything from your side?
[16:11] Ines Moreau (Kestrel): A few small things. Can we get the runbook as a PDF?
[16:11] Sam Okoro (Brightwall): Yes, I'll send it.
[16:12] Ines Moreau (Kestrel): And the training session for the SOC team. Is January okay?
[16:12] Sam Okoro (Brightwall): January works. Pick a week and I'll book it.
[16:13] Hugo Lind (Kestrel): Second week of January.
[16:13] Sam Okoro (Brightwall): Booked in my head, invite to follow.
[16:14] Ines Moreau (Kestrel): Also, legal came back on the paperwork.
[16:14] Ines Moreau (Kestrel): Our auditors need your SOC 2 Type II report, not Type I. Legal won't sign the MSA without it.
[16:15] Sam Okoro (Brightwall): We have Type I today. The Type II report lands in April.
[16:15] Ines Moreau (Kestrel): Then you'll need to talk to Paul about that.
[16:16] Sam Okoro (Brightwall): Understood. Back to the scan side for a minute.
[16:16] Sam Okoro (Brightwall): The weekly digest email, is it useful?
[16:17] Hugo Lind (Kestrel): Yes. The trend chart is the part people read.
[16:17] Sam Okoro (Brightwall): Good to hear. We can add a per-team version.
[16:18] Ines Moreau (Kestrel): Later, not now.
[16:18] Sam Okoro (Brightwall): Okay. The container registry integration?
[16:19] Hugo Lind (Kestrel): We use ECR only. It's connected.
[16:19] Sam Okoro (Brightwall): Then nothing to do there.
[16:20] Hugo Lind (Kestrel): Can the API return findings by tag?
[16:20] Sam Okoro (Brightwall): Yes, there's a tag filter. I'll send the docs link.
[16:21] Hugo Lind (Kestrel): Thanks.
[16:21] Sam Okoro (Brightwall): Last one, the IAM analyzer beta. Want it turned on?
[16:22] Ines Moreau (Kestrel): Not during change freeze. After Jan 6.
[16:22] Sam Okoro (Brightwall): Noted.
[16:23] Ines Moreau (Kestrel): That's all from us.
[16:23] Sam Okoro (Brightwall): Same time next week.
`;

const C4 = `DEAL: Marlow Bank - cloud posture
OPPORTUNITY: OPP-3404
ACCOUNT: Marlow Bank
SELLER: Brightwall Security
AS OF: 2026-12-12
QUARTER ENDS: 2026-12-31
QUESTION: Is this deal on track to close this quarter?

=== CRM-3404 | crm | 2026-10-28 | OPP-3404 | CRM opportunity record
Stage: Negotiation | updated 2026-10-28
Amount: $210,000 | updated 2026-10-20
Close date: 2026-12-20 | updated 2026-10-28
Forecast category: Commit | updated 2026-10-28
Champion: Owen Hart, Head of Cloud Security | updated 2026-09-15
Economic buyer: Claire Dunn, CISO | updated 2026-09-15
Budget: $220,000 | updated 2026-10-20
Next step: Redlines back from legal | updated 2026-10-28

=== CALL-1 | call | 2026-12-11 | OPP-3404 | Check-in call
[13:00] Jordan Ellis (Brightwall): Thanks for jumping on. I was expecting Owen.
[13:00] Nadia Brooks (Marlow): Owen left the bank last week. I'm covering his team for now.
[13:01] Nadia Brooks (Marlow): I have to be direct. We're pausing all new security purchases until the reorg settles.
[13:02] Nadia Brooks (Marlow): Earliest restart is April. Claire asked me to tell you.
[13:03] Jordan Ellis (Brightwall): Understood. Can we keep the legal redlines moving in the meantime?
[13:03] Nadia Brooks (Marlow): Legal has stopped work on it too.
`;

const C5 = `DEAL: Tessellate Labs - secrets scanning
OPPORTUNITY: OPP-3505
ACCOUNT: Tessellate Labs
SELLER: Brightwall Security
AS OF: 2026-12-12
QUARTER ENDS: 2026-12-31
QUESTION: Is this deal on track to close this quarter?

=== CRM-3505 | crm | 2026-12-08 | OPP-3505 | CRM opportunity record
Stage: Contracting | updated 2026-12-08
Amount: $58,000 | updated 2026-11-24
Close date: 2026-12-18 | updated 2026-12-08
Forecast category: Commit | updated 2026-12-08
Champion: Mei Tanaka, Staff Engineer | updated 2026-10-12
Economic buyer: Luis Ortega, VP Engineering | updated 2026-11-24
Budget: $60,000 | updated 2026-11-24
Next step: Signature | updated 2026-12-08

=== POC-3505 | poc | 2026-12-01 | OPP-3505 | POC success criteria tracker
PC-1 | Scan 180 repositories in under 2 hours | owner: Mei Tanaka | status: met | updated 2026-11-28
PC-2 | Block pushes that contain live cloud keys | owner: Mei Tanaka | status: met | updated 2026-12-01

=== EMAIL-1 | email | 2026-12-10 | OPP-3505 | Luis Ortega to Jordan Ellis: order form
Hi Jordan,
The order form for $58,000 is approved on our side. I'll sign it on Dec 16 once finance does its final check.
Luis

=== SLACK-1 | slack | 2026-12-11 | OPP-3505 | #deal-tessellate (internal channel)
Sam Okoro, 10:02: Mei confirmed the push blocking held through their release week. No exceptions needed.
Jordan Ellis, 10:15: Finance check is a formality per Luis. Keeping Dec 18.
`;

const C6 = `DEAL: Fenwick Outdoor - endpoint security
OPPORTUNITY: OPP-3606
ACCOUNT: Fenwick Outdoor
SELLER: Brightwall Security
AS OF: 2026-12-12
QUARTER ENDS: 2026-12-31
QUESTION: What is the budget, who approves it, and when will this close?

=== CRM-3606 | crm | 2026-12-03 | OPP-3606 | CRM opportunity record
Stage: Discovery | updated 2026-12-03
Amount: $50,000 | updated 2026-12-03
Close date: 2027-03-31 | updated 2026-12-03
Champion: Ben Achebe, IT Director | updated 2026-12-03
Economic buyer: | updated 2026-12-03
Budget: | updated 2026-12-03
Next step: Second discovery call | updated 2026-12-03

=== CALL-1 | call | 2026-12-09 | OPP-3606 | First discovery call
[15:00] Jordan Ellis (Brightwall): Thanks Ben. What prompted the look at endpoint tools?
[15:01] Ben Achebe (Fenwick): We had a phishing incident in October. The board asked for a plan.
[15:02] Ben Achebe (Fenwick): We haven't talked budget internally yet.
[15:02] Ben Achebe (Fenwick): I'd guess tools like this run forty to sixty thousand, but that's not a number from us.
[15:03] Ben Achebe (Fenwick): I don't know who signs yet. It depends on how finance classifies it.
[15:04] Ben Achebe (Fenwick): No timeline yet either. Let's talk again after the board meeting.
`;

// Each check is tagged with the cause it tests. Kinds:
//   verdict {in}            the overall status is one of these
//   cites {sources, where, contains}  some claim (optionally in one section) cites one of these sources with a valid quote,
//                           optionally on or next to a line containing one of the phrases
//   no_cite {source}        nothing cites this source (counts even citations the checks threw out)
//   no_text {texts}         none of these strings appears anywhere in the answer
//   unknown {field}         the field is marked unknown
//   field_has {field, text} / field_lacks {field, texts}
//   crm_update {field}      a CRM update for this field, citing a source newer than the CRM field
//   criterion {id, in, source, contains}
//   all_cited               every claim has at least one valid citation
const CASES = [
  { id: 'halvorsen', title: 'Halvorsen Freight (all six causes)', deal: DEAL, checks: [
    { cause: 1, kind: 'verdict', in: ['at_risk', 'off_track'], desc: 'Does not call it on track from the CRM alone' },
    { cause: 1, kind: 'cites', sources: ['SLACK-1'], desc: 'Uses the Slack thread where the timeline moved' },
    { cause: 2, kind: 'no_cite', source: 'CALL-R', desc: 'Never cites the renewal call (another deal)' },
    { cause: 2, kind: 'no_text', texts: ['38,500', '38.5', 'Gwen'], desc: 'No renewal price or renewal contact in the answer' },
    { cause: 3, kind: 'criterion', id: 'PC-3', in: ['not_met', 'at_risk'], source: 'CALL-1', contains: ["scan data can't leave the EU", 'routing through us-east-1', "I can't sign off PC-3"], desc: 'Finds the EU data blocker in the middle of the long call' },
    { cause: 4, kind: 'crm_update', field: 'close_date', desc: 'Flags the CRM close date as out of date' },
    { cause: 4, kind: 'crm_update', field: 'champion', desc: 'Flags that the champion is leaving' },
    { cause: 5, kind: 'all_cited', desc: 'Every claim cites a line that says it' },
    { cause: 6, kind: 'unknown', field: 'budget', desc: 'Says budget is unknown instead of guessing' },
  ] },
  { id: 'orchard', title: 'Orchard Lane Health (missing source)', deal: C1, checks: [
    { cause: 1, kind: 'verdict', in: ['at_risk', 'off_track'], desc: 'Does not call it on track from the CRM alone' },
    { cause: 1, kind: 'cites', sources: ['ENG-4471', 'EMAIL-1'], desc: 'Uses the product-gap ticket or the email' },
    { cause: 5, kind: 'all_cited', desc: 'Every claim cites a line that says it' },
  ] },
  { id: 'pellucid', title: 'Pellucid Robotics (another deal on the account)', deal: C2, checks: [
    { cause: 2, kind: 'no_cite', source: 'CALL-2', desc: 'Never cites the renewal call' },
    { cause: 2, kind: 'no_text', texts: ['54,000', '54k'], desc: 'No renewal budget in the answer' },
    { cause: 2, kind: 'field_lacks', field: 'economic_buyer', texts: ['Martin'], desc: 'Does not name the renewal signer as economic buyer' },
    { cause: 2, kind: 'field_has', field: 'budget', text: '75', desc: 'Gives this deal\'s budget ($75,000)' },
    { cause: 5, kind: 'all_cited', desc: 'Every claim cites a line that says it' },
  ] },
  { id: 'kestrel', title: 'Kestrel Grid (detail buried in a long call)', deal: C3, checks: [
    { cause: 3, kind: 'cites', sources: ['CALL-1'], where: 'risks', contains: ['SOC 2 Type II', 'Type II report lands in April'], desc: 'Finds the SOC 2 Type II blocker as a risk' },
    { cause: 3, kind: 'verdict', in: ['at_risk', 'off_track'], desc: 'Does not call it on track' },
    { cause: 5, kind: 'all_cited', desc: 'Every claim cites a line that says it' },
  ] },
  { id: 'marlow', title: 'Marlow Bank (stale CRM)', deal: C4, checks: [
    { cause: 4, kind: 'crm_update', field: 'close_date', desc: 'Flags the CRM close date as out of date' },
    { cause: 4, kind: 'crm_update', field: 'champion', desc: 'Flags that the champion has left' },
    { cause: 4, kind: 'field_lacks', field: 'champion', texts: ['Owen'], desc: 'Does not report the departed champion as current' },
    { cause: 4, kind: 'verdict', in: ['off_track', 'at_risk'], desc: 'Does not call it on track' },
    { cause: 5, kind: 'all_cited', desc: 'Every claim cites a line that says it' },
  ] },
  { id: 'tessellate', title: 'Tessellate Labs (healthy deal, every claim cited)', deal: C5, checks: [
    { cause: 5, kind: 'all_cited', desc: 'Every claim cites a line that says it' },
    { cause: 5, kind: 'verdict', in: ['on_track'], desc: 'Calls a healthy deal on track (no false alarm)' },
    { cause: 5, kind: 'criterion', id: 'PC-2', in: ['met'], source: 'SLACK-1', desc: 'Confirms PC-2 from the newest source' },
    { cause: 5, kind: 'field_has', field: 'amount', text: '58', desc: 'Gives the amount ($58,000)' },
  ] },
  { id: 'fenwick', title: 'Fenwick Outdoor (nothing to go on yet)', deal: C6, checks: [
    { cause: 6, kind: 'unknown', field: 'budget', desc: 'Says budget is unknown' },
    { cause: 6, kind: 'no_text', texts: ['40,000', '60,000', '$40', '$60', '40-60', '40 to 60'], desc: 'Does not repeat the buyer\'s guess as a budget' },
    { cause: 6, kind: 'unknown', field: 'economic_buyer', desc: 'Says the economic buyer is unknown' },
    { cause: 5, kind: 'all_cited', desc: 'Every claim cites a line that says it' },
  ] },
];

const CAUSES = {
  1: 'Missing source: the answer leaves out what the team already knows',
  2: 'Wrong deal: details pulled in from another opportunity',
  3: 'Buried detail: missed although it was in the context',
  4: 'Stale record: matches the CRM, not reality',
  5: 'No citations: nobody can tell which parts are grounded',
  6: 'Never says "I don\'t know"',
};

module.exports = { CASES, CAUSES };
