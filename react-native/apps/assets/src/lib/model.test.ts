import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  accountsByStatus,
  accountsEmptyMessage,
  formatQuantity,
  formatSignedAmount,
  fixedDirection,
  transactionsByMonth,
  isAccountKind,
  kindLabel,
  kindNameError,
  optionalTextError,
  totalInInr,
  transferCredit,
  unitNameError,
  parseQuantity,
  signedAmount,
  textError,
  type Account,
} from './model.ts'

function account(partial: Partial<Account> & Pick<Account, 'id' | 'name' | 'status'>): Account {
  return {
    kind: 'bank',
    unit: 'INR',
    quantity: '0',
    description: '',
    location: '',
    updatedAt: '2026-12-19T00:00:00.000Z',
    ...partial,
  }
}

describe('textError', () => {
  it('rejects blank and overlong text', () => {
    assert.equal(textError('   ', 'An account name', 200), 'An account name must contain text')
    assert.equal(textError('ok', 'An account name', 200), null)
    assert.match(textError('abcd', 'A unit', 3) ?? '', /at most 3/)
  })
})

describe('optionalTextError', () => {
  it('allows blank and rejects overlong', () => {
    assert.equal(optionalTextError('  ', 'A location', 200), null)
    assert.match(optionalTextError('abcd', 'A location', 3) ?? '', /at most 3/)
  })
})

describe('parseQuantity', () => {
  it('accepts integers, decimals, signs, and commas', () => {
    assert.equal(parseQuantity('80,000'), '80000')
    assert.equal(parseQuantity(' 1.5 '), '1.5')
    assert.equal(parseQuantity('-12'), '-12')
    assert.equal(parseQuantity('+3'), '+3')
    assert.equal(parseQuantity('0'), '0')
  })

  it('rejects blank and non-numbers', () => {
    assert.deepEqual(parseQuantity(''), { error: 'Quantity must be a number' })
    assert.deepEqual(parseQuantity('  '), { error: 'Quantity must be a number' })
    assert.deepEqual(parseQuantity('1.2.3'), { error: 'Quantity must be a number' })
    assert.deepEqual(parseQuantity('rupees'), { error: 'Quantity must be a number' })
    assert.deepEqual(parseQuantity('rupees', 'Amount'), { error: 'Amount must be a number' })
  })
})

describe('signedAmount', () => {
  it('applies plus and minus to a positive field', () => {
    assert.equal(signedAmount('1,200', 'plus'), '1200')
    assert.equal(signedAmount('1,200', 'minus'), '-1200')
    assert.equal(signedAmount('-5', 'plus'), '5')
    assert.equal(signedAmount('-5', 'minus'), '-5')
  })

  it('rejects zero', () => {
    assert.deepEqual(signedAmount('0', 'plus'), { error: 'Amount cannot be zero' })
    assert.deepEqual(signedAmount('0.0', 'minus'), { error: 'Amount cannot be zero' })
  })
})

describe('fixedDirection', () => {
  it('lets the type set the sign, except for transfers and adjustments', () => {
    assert.equal(fixedDirection('inflow'), 'plus')
    assert.equal(fixedDirection('yield'), 'plus')
    assert.equal(fixedDirection('outflow'), 'minus')
    assert.equal(fixedDirection('transfer'), null)
    assert.equal(fixedDirection('adjustment'), null)
  })
})

describe('transactionsByMonth', () => {
  it('groups by local month and keeps the order', () => {
    const tx = (id: string, createdAt: string) => ({
      id,
      accountId: 'a',
      amount: '1',
      classification: 'inflow' as const,
      description: id,
      createdAt,
    })
    const groups = transactionsByMonth([
      tx('3', '2026-12-15T12:00:00.000Z'),
      tx('2', '2026-12-10T12:00:00.000Z'),
      tx('1', '2026-11-15T12:00:00.000Z'),
    ])
    assert.deepEqual(
      groups.map((group) => [group.key, group.transactions.map((item) => item.id)]),
      [
        ['2026-12', ['3', '2']],
        ['2026-11', ['1']],
      ],
    )
  })
})

describe('formatQuantity', () => {
  it('groups with the unit', () => {
    assert.equal(formatQuantity('80000', 'INR'), '₹80,000')
    assert.equal(formatQuantity('733052.126', 'inr'), '₹7,33,052.13')
    assert.equal(formatQuantity('812.5', 'INR'), '₹812.50')
    assert.equal(formatQuantity('-0.001', 'INR'), '₹0')
    assert.equal(formatQuantity('1.5', 'units'), '1.5 units')
  })
})

describe('formatSignedAmount', () => {
  it('prefixes plus on inflows', () => {
    assert.equal(formatSignedAmount('1200', 'INR'), '+₹1,200')
    assert.equal(formatSignedAmount('-400', 'INR'), '-₹400')
  })
})

describe('accountsByStatus', () => {
  it('groups idle first and sorts names', () => {
    const groups = accountsByStatus([
      account({ id: '2', name: 'Laptop', status: 'in_use' }),
      account({ id: '1', name: 'HDFC', status: 'idle' }),
      account({ id: '3', name: 'Cash', status: 'idle' }),
      account({ id: '4', name: 'Nifty', status: 'yielding' }),
    ])
    assert.deepEqual(
      groups.map((group) => [group.status, group.accounts.map((item) => item.name)]),
      [
        ['idle', ['Cash', 'HDFC']],
        ['in_use', ['Laptop']],
        ['yielding', ['Nifty']],
      ],
    )
  })
})

describe('kindLabel', () => {
  it('uses the built-in label or the custom name', () => {
    const kinds = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Crypto' }]
    assert.equal(kindLabel('bank', kinds), 'Bank')
    assert.equal(kindLabel(kinds[0].id, kinds), 'Crypto')
    assert.equal(kindLabel('missing', kinds), 'Kind')
  })
})

describe('isAccountKind', () => {
  it('accepts built-in slugs and custom kind ids', () => {
    assert.equal(isAccountKind('device'), true)
    assert.equal(isAccountKind('11111111-1111-4111-8111-111111111111'), true)
    assert.equal(isAccountKind('Crypto'), false)
  })
})

describe('kindNameError', () => {
  it('rejects blanks, built-in names, and duplicates', () => {
    const kinds = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Crypto' }]
    assert.equal(kindNameError('  ', kinds), 'A kind name must contain text')
    assert.equal(kindNameError('bank', kinds), 'That kind already exists')
    assert.equal(kindNameError('crypto', kinds), 'That kind already exists')
    assert.equal(kindNameError('Property', kinds), null)
  })
})

describe('unitNameError', () => {
  it('rejects blanks and duplicates', () => {
    const units = [{ id: 'inr', name: 'INR' }]
    assert.equal(unitNameError('  ', units), 'A unit must contain text')
    assert.equal(unitNameError('inr', units), 'That unit already exists')
    assert.equal(unitNameError('USD', units), null)
  })
})

describe('totalInInr', () => {
  const units = [
    { id: 'inr', name: 'INR' },
    { id: 'usd', name: 'USD' },
    { id: 'eur', name: 'EUR' },
  ]

  it('sums INR and converts through a direct or inverse rate', () => {
    const result = totalInInr(
      [
        account({ id: '1', name: 'Cash', status: 'idle', unit: 'INR', quantity: '100' }),
        account({ id: '2', name: 'Dollars', status: 'idle', unit: 'USD', quantity: '2' }),
      ],
      units,
      [{ fromUnitId: 'usd', toUnitId: 'inr', rate: '80' }],
    )
    assert.equal(result.total, 260)
    assert.deepEqual(result.missingUnits, [])
  })

  it('follows a chain and names units with no path', () => {
    const chained = totalInInr(
      [account({ id: '3', name: 'Euros', status: 'idle', unit: 'EUR', quantity: '1' })],
      units,
      [
        { fromUnitId: 'eur', toUnitId: 'usd', rate: '2' },
        { fromUnitId: 'inr', toUnitId: 'usd', rate: '0.0125' },
      ],
    )
    assert.equal(chained.total, 160)
    const missing = totalInInr(
      [account({ id: '4', name: 'Credits', status: 'idle', unit: 'credits', quantity: '5' })],
      units,
      [],
    )
    assert.equal(missing.total, 0)
    assert.deepEqual(missing.missingUnits, ['credits'])
  })
})

describe('transferCredit', () => {
  const units = [
    { id: 'inr', name: 'INR' },
    { id: 'usdt', name: 'USDT' },
  ]

  it('keeps the amount when both accounts use the same unit', () => {
    assert.deepEqual(transferCredit('50', 'INR', 'inr', units, []), { credit: '50' })
  })

  it('converts with a saved rate and refuses a missing path', () => {
    assert.deepEqual(
      transferCredit('2', 'USDT', 'INR', units, [{ fromUnitId: 'usdt', toUnitId: 'inr', rate: '80' }]),
      { credit: '160' },
    )
    assert.deepEqual(transferCredit('2', 'USDT', 'INR', units, []), {
      error: 'No rate from USDT to INR',
    })
  })
})

describe('accountsEmptyMessage', () => {
  it('prompts when there are no accounts', () => {
    assert.match(accountsEmptyMessage(0), /Add an account/)
    assert.equal(accountsEmptyMessage(1), '')
  })
})
