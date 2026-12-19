import { describe, it, expect } from 'vitest'
import { roomNumbers, firstClash, describeRange, MAX_ROOMS_PER_TYPE } from '@/lib/onboarding/room-numbers'

describe('roomNumbers', () => {
  it('counts up from a plain number', () => {
    expect(roomNumbers('101', 3)).toEqual(['101', '102', '103'])
  })
  it('keeps a letter prefix', () => {
    expect(roomNumbers('A1', 3)).toEqual(['A1', 'A2', 'A3'])
  })
  it('keeps zero padding', () => {
    expect(roomNumbers('G-01', 3)).toEqual(['G-01', 'G-02', 'G-03'])
    expect(roomNumbers('G-09', 2)).toEqual(['G-09', 'G-10'])
  })
  it('grows past the padding width', () => {
    expect(roomNumbers('99', 3)).toEqual(['99', '100', '101'])
  })
  it('numbers a name with no digits', () => {
    expect(roomNumbers('Rose', 1)).toEqual(['Rose'])
    expect(roomNumbers('Rose', 2)).toEqual(['Rose 1', 'Rose 2'])
  })
  it('trims and handles empty or zero', () => {
    expect(roomNumbers('  7 ', 2)).toEqual(['7', '8'])
    expect(roomNumbers('', 3)).toEqual([])
    expect(roomNumbers('1', 0)).toEqual([])
  })
  it('caps the count', () => {
    expect(roomNumbers('1', 10_000)).toHaveLength(MAX_ROOMS_PER_TYPE)
  })
})

describe('firstClash', () => {
  it('finds a number used twice across types', () => {
    expect(firstClash([roomNumbers('101', 5), roomNumbers('105', 2)])).toBe('105')
  })
  it('ignores case', () => {
    expect(firstClash([['a1'], ['A1']])).toBe('A1')
  })
  it('returns null when all are different', () => {
    expect(firstClash([roomNumbers('101', 5), roomNumbers('201', 5)])).toBeNull()
  })
})

describe('describeRange', () => {
  it('reads naturally', () => {
    expect(describeRange(['101'])).toBe('101')
    expect(describeRange(['101', '102'])).toBe('101 and 102')
    expect(describeRange(['101', '102', '103'])).toBe('101 to 103')
  })
})
