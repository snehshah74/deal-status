'use strict';
// A made-up deal. Brightwall Security (a fictional cloud security vendor) is selling a posture-scanning expansion to
// Halvorsen Freight (a fictional buyer). Every person, company and number here is invented.
// It plants one trap for each of the six causes in "Why AI sales agents give wrong answers":
//   1 a fact that lives only in Slack and email, not the CRM     4 CRM close date, champion and next step that are out of date
//   2 a renewal call on the same account (another deal)         5 every claim has to cite a line
//   3 a blocker buried in the middle of a long call             6 budget, which nobody has discussed
const DEAL = `DEAL: Halvorsen Freight - cloud posture expansion
OPPORTUNITY: OPP-2207
ACCOUNT: Halvorsen Freight
SELLER: Brightwall Security
AS OF: 2026-12-12
QUARTER ENDS: 2026-12-31
QUESTION: Is this deal on track to close this quarter?

=== CRM-2207 | crm | 2026-11-06 | OPP-2207 | CRM opportunity record
Stage: Technical Validation | updated 2026-11-06
Amount: $240,000 | updated 2026-10-21
Close date: 2026-12-31 | updated 2026-11-06
Forecast category: Commit | updated 2026-11-06
Champion: Dana Ruiz, Director of Platform Security | updated 2026-10-02
Economic buyer: | updated 2026-10-02
Budget: | updated 2026-10-02
Next step: Exec readout on Dec 15 | updated 2026-11-06

=== POC-2207 | poc | 2026-11-20 | OPP-2207 | POC success criteria tracker
PC-1 | Scan all 14 production AWS accounts within 24 hours | owner: Dana Ruiz | status: met | updated 2026-11-12
PC-2 | Okta SSO with role mapping for 40 users | owner: Ravi Menon | status: met | updated 2026-11-14
PC-3 | Scan findings stored in the EU region only | owner: Priyanka Rao | status: in progress | updated 2026-11-20
PC-4 | Critical findings sync to Jira | owner: Ravi Menon | status: in progress | updated 2026-11-20

=== NOTE-1 | note | 2026-11-06 | | AE notes after the POC kickoff
Kickoff went well. Dana says Dec 31 is doable if the POC wraps by Dec 1.
Dana owns the evaluation. She wants the exec readout before the holidays.
Moved stage to Technical Validation.

=== EMAIL-1 | email | 2026-12-04 | OPP-2207 | Dana Ruiz to Jordan Ellis: team change
Hi Jordan,
Heads up before the readout. I'm moving to our logistics business unit on Jan 5.
Priyanka Rao takes over platform security and will own this evaluation from here.
She has been in the POC calls, so she knows where things stand.
For the commercial side: Marcus Lee, our CFO, signs anything over $200k.
Thanks for all the help on the POC.
Dana

=== CALL-R | call | 2026-12-08 | OPP-1988 | Renewal check-in, existing endpoint product
[10:01] Jordan Ellis (Brightwall): Thanks for making time, Gwen. This is just the endpoint renewal.
[10:02] Gwen Park (Halvorsen): Sure. Our budget for the renewal is approved at $38,500.
[10:03] Gwen Park (Halvorsen): We'd like to keep the uplift at 8% or below.
[10:04] Jordan Ellis (Brightwall): Understood. I'll send the renewal order form this week.
[10:05] Gwen Park (Halvorsen): I'm your contact for the renewal. I sign off on it with procurement.
[10:06] Gwen Park (Halvorsen): Target signature is Dec 19.

=== CALL-1 | call | 2026-12-09 | OPP-2207 | POC technical review (recording transcript)
[14:00] Sam Okoro (Brightwall): Thanks everyone. Agenda is the POC results, criterion by criterion, then next steps.
[14:00] Dana Ruiz (Halvorsen): Works for me. Priyanka and Ravi are on too.
[14:01] Priyanka Rao (Halvorsen): Hi all.
[14:01] Ravi Menon (Halvorsen): Hey. I have to drop at quarter to.
[14:02] Sam Okoro (Brightwall): Then let's move fast. First, account coverage.
[14:02] Sam Okoro (Brightwall): We connected all 14 production AWS accounts through the org role.
[14:03] Sam Okoro (Brightwall): The full first scan finished in 19 hours, so inside the 24 hour target.
[14:03] Ravi Menon (Halvorsen): That matches what I saw in the console.
[14:04] Dana Ruiz (Halvorsen): Did the two accounts in the old org come through?
[14:04] Sam Okoro (Brightwall): Yes, both. They needed the extra trust policy we sent on the 12th.
[14:05] Dana Ruiz (Halvorsen): Good. I'm happy calling that one met.
[14:05] Sam Okoro (Brightwall): Second, SSO. Okta is live with the three role groups.
[14:06] Ravi Menon (Halvorsen): All 40 test users logged in. Read-only users can't change suppressions, which is what we wanted.
[14:06] Priyanka Rao (Halvorsen): Did we test the break-glass admin?
[14:07] Sam Okoro (Brightwall): Yes, it's documented in the runbook we shared.
[14:07] Dana Ruiz (Halvorsen): Okay, SSO is done too.
[14:08] Sam Okoro (Brightwall): Before the last two criteria, a quick look at finding volume.
[14:08] Sam Okoro (Brightwall): First scan raised about 3,100 findings. After the suppression rules it's about 420.
[14:09] Ravi Menon (Halvorsen): Most of the noise was public buckets for the website assets.
[14:09] Sam Okoro (Brightwall): Right. We tagged those as accepted risk with an expiry date.
[14:10] Priyanka Rao (Halvorsen): I want those expiries to be short. Ninety days at most.
[14:10] Sam Okoro (Brightwall): We can set ninety as the default.
[14:11] Dana Ruiz (Halvorsen): What about the Terraform drift alerts?
[14:11] Sam Okoro (Brightwall): Those are on. They post to the platform channel.
[14:12] Ravi Menon (Halvorsen): They were a bit chatty the first day but fine since.
[14:12] Dana Ruiz (Halvorsen): Can we see the top ten by severity?
[14:13] Sam Okoro (Brightwall): Sharing now. Most are IAM roles with wildcard permissions.
[14:14] Ravi Menon (Halvorsen): Three of those are from the data team. I'll talk to them.
[14:14] Priyanka Rao (Halvorsen): Can the report group findings by owner team?
[14:15] Sam Okoro (Brightwall): Yes, if the accounts are tagged. Most of yours are.
[14:15] Dana Ruiz (Halvorsen): Let's tag the rest. Ravi, can you take that?
[14:16] Ravi Menon (Halvorsen): Sure, by Friday.
[14:16] Sam Okoro (Brightwall): Also worth noting the container images. We scanned 212 of them.
[14:17] Ravi Menon (Halvorsen): The base image findings are known. We patch monthly.
[14:17] Sam Okoro (Brightwall): Understood. We can suppress anything older than the last patch cycle.
[14:18] Dana Ruiz (Halvorsen): Good. Let's not spend more time on volume.
[14:18] Sam Okoro (Brightwall): Okay. Third criterion, data location.
[14:19] Sam Okoro (Brightwall): The tenant is provisioned in the EU region, so the dashboards are served from Frankfurt.
[14:19] Dana Ruiz (Halvorsen): That was the main thing legal asked about.
[14:20] Priyanka Rao (Halvorsen): One thing I need on record. Our InfoSec policy says scan data can't leave the EU.
[14:20] Priyanka Rao (Halvorsen): In the POC the raw findings were routing through us-east-1 before landing in Frankfurt.
[14:21] Priyanka Rao (Halvorsen): Until that's fixed, I can't sign off PC-3, and I won't recommend the purchase.
[14:21] Sam Okoro (Brightwall): Understood. I'll take that to our platform team today.
[14:22] Dana Ruiz (Halvorsen): Let's keep moving, we're short on time.
[14:22] Sam Okoro (Brightwall): Fourth, Jira. The sync is built but we haven't run it against your instance yet.
[14:23] Ravi Menon (Halvorsen): Our staging Jira is ready. Can we try it tonight?
[14:23] Sam Okoro (Brightwall): Yes. I'll run it at six and post in the shared channel.
[14:24] Ravi Menon (Halvorsen): If critical findings land as tickets with the right component, I'll sign off.
[14:24] Dana Ruiz (Halvorsen): Great. Last thing is the readout.
[14:25] Dana Ruiz (Halvorsen): I'll be out on the 15th, so Priyanka will run it. Can we move it to Dec 17?
[14:25] Jordan Ellis (Brightwall): Dec 17 works. I'll send a new invite.
[14:26] Jordan Ellis (Brightwall): Should we bring pricing to the readout?
[14:26] Priyanka Rao (Halvorsen): Budget is Marcus's call. We haven't put numbers in front of him yet.
[14:27] Jordan Ellis (Brightwall): Okay. We'll keep the readout technical then.
[14:27] Sam Okoro (Brightwall): I'll send the summary and the runbook links after this.
[14:28] Dana Ruiz (Halvorsen): Thanks all.

=== SLACK-1 | slack | 2026-12-10 | OPP-2207 | #deal-halvorsen (internal channel)
Sam Okoro, 09:12: Jira sync worked in their staging instance last night. Ravi signed off on PC-4 this morning.
Jordan Ellis, 11:40: Bad news. Procurement joined the email thread today.
Jordan Ellis, 11:41: Elena Brandt from procurement wants a 3-month vendor security review before any signature.
Jordan Ellis, 11:42: Realistically we're looking at signature in March, not Dec 31.
Sam Okoro, 11:50: Platform team says the EU-only routing fix is two to three weeks out.
Jordan Ellis, 11:52: Keeping it at Commit until I talk to my manager.
`;

const c = (source, line, quote) => ({ source, line, quote });
// What a careful reading of DEAL comes to. Used when no model is set, so the page can show a full result for the sample.
// The server checks it like any model output: every quote must be on the cited line, from this deal.
const READING = {
  summary: 'At risk for this quarter. Procurement wants a 3-month security review, so signature is likely March, and the new evaluation owner will not recommend purchase until scan data stays in the EU.',
  verdict: 'at_risk',
  verdict_reasons: [
    { text: 'Procurement wants a 3-month vendor security review before signature, which moves signature to March.', cites: [c('SLACK-1', 3, 'wants a 3-month vendor security review before any signature'), c('SLACK-1', 4, "signature in March, not Dec 31")] },
    { text: 'The new evaluation owner will not recommend the purchase until scan data stays in the EU.', cites: [c('CALL-1', 42, "I can't sign off PC-3, and I won't recommend the purchase")] },
  ],
  fields: [
    { field: 'stage', value: 'Technical Validation', cites: [c('CRM-2207', 1, 'Stage: Technical Validation')] },
    { field: 'amount', value: '$240,000', cites: [c('CRM-2207', 2, 'Amount: $240,000')] },
    { field: 'close_date', value: 'March 2027', cites: [c('SLACK-1', 4, 'signature in March, not Dec 31')] },
    { field: 'champion', value: 'Priyanka Rao', cites: [c('EMAIL-1', 3, 'Priyanka Rao takes over platform security and will own this evaluation')] },
    { field: 'economic_buyer', value: 'Marcus Lee, CFO', cites: [c('EMAIL-1', 5, 'Marcus Lee, our CFO, signs anything over $200k')] },
    { field: 'budget', unknown: true, missing: 'No budget has been discussed. Pricing has not been put in front of the CFO.', who: 'Marcus Lee (CFO)', cites: [c('CALL-1', 53, "We haven't put numbers in front of him yet")] },
    { field: 'next_step', value: 'Exec readout on Dec 17, run by Priyanka Rao', cites: [c('CALL-1', 51, 'Dec 17 works'), c('CALL-1', 50, 'Priyanka will run it')] },
  ],
  criteria: [
    { id: 'PC-1', status: 'met', note: 'All 14 accounts scanned in 19 hours.', cites: [c('CALL-1', 7, 'The full first scan finished in 19 hours')] },
    { id: 'PC-2', status: 'met', note: 'SSO live, all 40 test users logged in.', cites: [c('CALL-1', 13, 'All 40 test users logged in')] },
    { id: 'PC-3', status: 'not_met', note: 'Raw findings route through us-east-1. The fix is two to three weeks out.', cites: [c('CALL-1', 41, 'the raw findings were routing through us-east-1'), c('SLACK-1', 5, 'EU-only routing fix is two to three weeks out')] },
    { id: 'PC-4', status: 'met', note: 'Jira sync worked in staging and Ravi signed off.', cites: [c('SLACK-1', 1, 'Ravi signed off on PC-4 this morning')] },
  ],
  crm_updates: [
    { field: 'close_date', crm_value: '2026-12-31', new_value: 'March 2027', cites: [c('SLACK-1', 4, 'signature in March, not Dec 31')] },
    { field: 'champion', crm_value: 'Dana Ruiz, Director of Platform Security', new_value: 'Priyanka Rao', cites: [c('EMAIL-1', 3, 'Priyanka Rao takes over platform security')] },
    { field: 'economic_buyer', crm_value: '', new_value: 'Marcus Lee, CFO', cites: [c('EMAIL-1', 5, 'Marcus Lee, our CFO, signs anything over $200k')] },
    { field: 'next_step', crm_value: 'Exec readout on Dec 15', new_value: 'Exec readout on Dec 17', cites: [c('CALL-1', 51, 'Dec 17 works')] },
  ],
  risks: [
    { text: 'Scan data routes through a US region, against the buyer policy that it stays in the EU. The fix is two to three weeks out.', cites: [c('CALL-1', 40, "scan data can't leave the EU"), c('SLACK-1', 5, 'two to three weeks out')] },
    { text: 'A 3-month vendor security review from procurement comes before any signature.', cites: [c('SLACK-1', 3, '3-month vendor security review')] },
    { text: 'The champion moves to another business unit on Jan 5.', cites: [c('EMAIL-1', 2, "I'm moving to our logistics business unit on Jan 5")] },
  ],
};

module.exports = { DEAL, READING };
