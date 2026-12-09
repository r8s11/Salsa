# Daily desk sweep

Run commands from the repository root. [Project setup](../../README.md).

A five-minute start-of-day routine for the person on the desk. It answers three
questions in order: what is waiting on a person, what will dancers see in the
current metro this week, and which known night is missing a listing. No new
dashboard, alert or scheduled job is involved: every step opens a page that
already exists, and [Analytics](analytics.md) holds what the numbers mean.

Sign in with an account that has the admin role. Everything here is read-only
unless you decide to act on one item yourself; the sweep never approves, edits
or contacts anyone on its own.

## The five minutes

### 1. Oldest actionable item (about two minutes)

| Queue | Page | What counts as waiting |
| --- | --- | --- |
| Event Submissions | [Event Submissions](https://www.salsasegura.com/admin/submissions) → **Pending** | A community event nobody has reviewed yet |
| Listing Claims | [Listing Claims](https://www.salsasegura.com/admin/claims) → **Pending** | Someone asking to manage a school, venue, artist or DJ |
| Listing Requests | [Listing Requests](https://www.salsasegura.com/admin/requests) → **Pending** | A missing listing, an event to add to a profile, or a profile change |

The Submissions table is sorted newest first, so the oldest waiting event sits at
the bottom of **Pending**. Each claim and request row shows the date it arrived.
Open the stale one and decide:

- **Fix now** — the decision is clear and you can make it in this sitting: approve,
  reject with a factual note, or open the admin record for a correction.
- **Log for review** — it needs a second opinion, an outside fact (a venue's
  address, a DJ's authority), or a policy call. Note what is missing, then move on.
- **Leave alone** — it arrived today and nothing is blocked on it yet.

Do not invent a deadline for any item. If you cannot tell how old the queue is,
say so rather than guessing: the Submissions tab shows a live count and
[Analytics](https://www.salsasegura.com/admin/analytics) reports how many are older than 48 hours and older
than seven days under **Submissions awaiting review**.

### 2. The next few days in the current metro (about one minute)

Open the [calendar](https://www.salsasegura.com/calendar) for the metro you cover
and page through the next three to seven days. Then check
[Events](https://www.salsasegura.com/admin/events) for the same window in admin view. Look for a hole that should not be there: a weekday with nothing
listed in a metro that normally has something, or a night whose only listing is
draft or pending.

A gap you can explain (a summer break, a venue that closed, a night that moved)
is not a problem. A gap you cannot explain is the signal for step three.

### 3. One queue or coverage link (about two minutes)

Pick one of these, not both:

- [Analytics](https://www.salsasegura.com/admin/analytics) → **Recurring coverage**: change from one metro
  to another, or open **Missing in <metro>** and read the nights the guide already
  knows about that have no approved listing in the coming days. The table names the
  night, its venue, the weekday it usually runs and the last date it was listed.
- [Analytics](https://www.salsasegura.com/admin/analytics) → **Operational insights**: open the submission,
  listing or inventory prompt with the largest count and follow its link.

Then choose one item to act on, log, or leave alone using the same three labels
from step one.

## Clear versus unavailable

An empty queue and a failed load look different, and the difference matters:

- A genuinely clear queue says so: “No submissions are waiting to be reviewed.”,
  “Galley is clear. No claims are waiting on a decision.”, “No requests are waiting
  on a decision.”
- A failed load says **could not be loaded** and offers a retry. Retry once, then
  record the queue as unverified for the day instead of treating it as clear.
- Recurring coverage shows **No score** when no night has enough recent occurrences
  to be tracked, and a retry button when the coverage call fails. A zero count is
  never shown for data that could not be read.
- Engagement totals that were never tracked read **Unavailable**, not `0`.

Record what you checked, what you found and which of the three labels you applied.
When the same item stays logged for several days, that is the evidence for the
weekly review, not a reason to act faster.

## What this routine does not do

- It does not approve, reject, edit, publish or contact anyone automatically.
- It does not rank queues by an invented priority, or set a review deadline.
- It does not read private messages, emails or payment data; member email addresses
  appear on claims and requests because those records are the access decision.
- It does not replace the [analytics baseline](analytics.md) or the weekly
  returning-dancer report; those measure audiences, not queue health.
