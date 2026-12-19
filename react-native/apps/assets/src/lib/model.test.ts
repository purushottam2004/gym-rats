import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  accountsByStatus,
  accountsEmptyMessage,
  formatQuantity,
  formatSignedAmount,
  optionalTextError,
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

describe('formatQuantity', () => {
  it('groups with the unit', () => {
    assert.equal(formatQuantity('80000', 'INR'), '80,000 INR')
    assert.equal(formatQuantity('1.5', 'units'), '1.5 units')
  })
})

describe('formatSignedAmount', () => {
  it('prefixes plus on inflows', () => {
    assert.equal(formatSignedAmount('1200', 'INR'), '+1,200 INR')
    assert.equal(formatSignedAmount('-400', 'INR'), '-400 INR')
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

describe('accountsEmptyMessage', () => {
  it('prompts when there are no accounts', () => {
    assert.match(accountsEmptyMessage(0), /Add an account/)
    assert.equal(accountsEmptyMessage(1), '')
  })
})
