import { useCallback, useEffect, useRef, useState } from 'react'

export type Burst<T> = T & { id: number }

/**
 * Krótkotrwałe efekty na mapie (odbiór Żorka, odkrycie heksa): każdy żyje `ms`, naraz najwyżej `max`
 * (najstarsze odpadają), timery sprzątane przy odmontowaniu.
 */
export function useBursts<T extends object>(ms: number, max: number) {
  const [bursts, setBursts] = useState<Burst<T>[]>([])
  const nextId = useRef(0)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())

  const fire = useCallback(
    (items: T[]) => {
      if (items.length === 0) return
      const fresh = items.map((item) => ({ ...item, id: nextId.current++ }))
      setBursts((list) => [...list, ...fresh].slice(-max))
      const ids = new Set(fresh.map((burst) => burst.id))
      const timer = setTimeout(() => {
        timers.current.delete(timer)
        setBursts((list) => list.filter((burst) => !ids.has(burst.id)))
      }, ms)
      timers.current.add(timer)
    },
    [ms, max],
  )

  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach(clearTimeout)
      pending.clear()
    }
  }, [])

  return { bursts, fire }
}
