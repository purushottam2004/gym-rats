# Assets

A personal board of what you have and what it is doing, so you can put it to better use. Quantity and a doing-status sit on every Account. Transactions change the quantity.

## Language

**Account**:
One holding you log: a bank balance, a fund, API credits, a laptop, a phone, or any other entity. It has a name, a kind, a quantity in a unit, a doing-status, an optional description of why it sits there, and an optional location.
_Avoid_: asset (as a second type), holding, wallet, item

**Kind**:
A label on an Account: Bank, Fund, Credits, Device, Other, or a name you add. Kind does not split Accounts into different objects.
_Avoid_: type, class, category (for this field)

**Quantity**:
How much is on the Account, in that Account's unit. The number on the Account is current. Creating the Account sets the opening quantity; later changes go through Transactions.
_Avoid_: balance (when the unit is not money), amount (for the Account itself)

**Unit**:
The measure of the Quantity: INR, or another name you add. You pick a Unit; you do not type a one-off label on the Account.
_Avoid_: currency (when the Account is not money)

**Rate**:
How many of one Unit equal one of another Unit. A Rate and its reverse both convert. The Accounts tab totals every Account in INR when a path of Rates reaches INR.
_Avoid_: exchange, conversion (as the object)

**Status**:
What the Account is doing right now: Idle (sitting unused), Reserved (kept for a purpose), In use (under load or deployed), or Yielding (generating returns by itself).
_Avoid_: state, condition, activity (for this field)

**Transaction**:
A plus or minus on one Account, with a description and a classification. It changes that Account's Quantity. The description can be edited. Deleting a Transaction reverses its amount on the Account. Deleting one side of a Transfer undoes both Accounts.
_Avoid_: entry, movement, posting

**Transfer**:
A move of Quantity from one Account to another. The amount is in the source Account's unit. If the units differ, Rates convert what arrives. Both Accounts get a Transfer Transaction.
_Avoid_: exchange (as the object)

**Classification**:
The typed reason on a Transaction: Inflow, Outflow, Yield, Transfer, or Adjustment.
_Avoid_: category, type (for this field)
