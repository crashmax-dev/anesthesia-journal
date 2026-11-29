import { watch } from 'vue'

import { lock, useJournal } from '@/shared/state/journal'

let sentinel: WakeLockSentinel | null = null
let generation = 0
let releasing = false
let bound = false

function dropped(current: number) {
  return current !== generation
}

async function discard(current: WakeLockSentinel) {
  releasing = true
  try {
    await current.release()
  } catch {
    // The browser has already released this sentinel.
  } finally {
    releasing = false
  }
}

async function acquire() {
  if (!('wakeLock' in navigator) || sentinel) return
  const current = ++generation
  try {
    const next = await navigator.wakeLock.request('screen')
    if (dropped(current)) {
      await discard(next)
      return
    }
    sentinel = next
    next.addEventListener('release', () => {
      if (sentinel !== next) return
      sentinel = null
      if (releasing) return
      void lock()
    })
  } catch {
    // The browser refused the lock. The journal stays open.
  }
}

async function releaseOwn() {
  generation += 1
  const current = sentinel
  sentinel = null
  if (!current) return
  await discard(current)
}

function onHidden() {
  if ('wakeLock' in navigator) return
  if (document.visibilityState !== 'hidden') return
  void lock()
}

export function bindScreenLock() {
  if (bound) return
  bound = true
  const journal = useJournal()
  watch(
    () => journal.ready && journal.pinEnabled && !journal.locked,
    (open) => {
      if (open) void acquire()
      else void releaseOwn()
    },
    { immediate: true },
  )
  document.addEventListener('visibilitychange', onHidden)
}
