import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAutosave } from './autosave'
import type { AnswerMap } from './types'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

const s = (score: number) => ({ kind: 'score' as const, score })

it('agrupa los cambios seguidos en un solo guardado', async () => {
  const save = vi.fn().mockResolvedValue(undefined)
  const q = createAutosave(save, () => {})
  q.set('A', s(1)); q.set('A', s(2)); q.set('B', s(3))
  await vi.advanceTimersByTimeAsync(800)
  expect(save.mock.calls).toEqual([[{ A: s(2), B: s(3) }]])
  expect(q.isDirty()).toBe(false)
})

it('no guarda en paralelo: lo respondido durante un guardado va después', async () => {
  const releases: (() => void)[] = []
  const save = vi.fn<(a: AnswerMap) => Promise<void>>(() => new Promise(r => { releases.push(r) }))
  const q = createAutosave(save, () => {})
  q.set('A', s(1))
  void q.flush()
  q.set('A', s(5))
  const done = q.flush()
  expect(save).toHaveBeenCalledTimes(1)
  releases[0]!()
  await vi.advanceTimersByTimeAsync(0)
  expect(save).toHaveBeenLastCalledWith({ A: s(5) })
  releases[1]!()
  expect(await done).toBe(true)
})

it('si falla conserva lo pendiente sin pisar lo más nuevo', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error('sin red')).mockResolvedValue(undefined)
  const states: string[] = []
  const q = createAutosave(save, st => states.push(st))
  q.set('A', s(1)); q.set('B', s(1))
  const first = q.flush()
  q.set('A', s(4))
  expect(await first).toBe(false)
  expect(q.isDirty()).toBe(true)
  expect(await q.flush()).toBe(true)
  expect(save).toHaveBeenLastCalledWith({ A: s(4), B: s(1) })
  expect(states).toEqual(['saving', 'error', 'saving', 'saved'])
})
