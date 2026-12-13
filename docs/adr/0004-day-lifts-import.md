# One-day lift overlays stay off the weekday plan

Importing a weekday plan with “Add to weekly schedule” off must show those lifts on one calendar day (empty until sets are logged) without changing `weekday_lifts`. A `day_lifts` table holds `(user_id, logged_on, lift_id)`. The Lifts day view merges weekday plan then day overlays. Turning the switch on merges into that day’s recurring `weekday_lifts` only. Both paths are merge-only.

## Considered options

- **Reuse `weekday_lifts` for temporary imports.** Rejected. A one-day borrow would pollute every future occurrence of that weekday.
- **Client-only session state.** Rejected. Leaving and returning to the day would drop the imported cards.
