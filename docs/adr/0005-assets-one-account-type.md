# One Account type in Assets

Bank balances, funds, API credits, and physical things (a laptop, a phone) are the same Account object, with a kind label, a quantity in a unit, and a doing-status. The home screen is a condition board of those Accounts, not a bank-style transaction feed.

## Considered options

- **Split financial accounts from physical assets.** Rejected for v1. The job is the same on both: how much, and what is it doing. Two types would duplicate screens before we know they need to diverge.
- **Net-worth dashboard as home.** Rejected as the whole home. The board stays a list of Accounts. A total in INR sits above that list, and only Accounts whose unit can reach INR through a Rate the person saved are included.

## Consequences

- Quantity always carries a unit. The INR total uses saved Rates. An Account with no path to INR stays on the board and is named as left out of the total.
- Writes go through Supabase RPCs so a Transaction and the Account quantity stay in one step, same pattern as Threads.
