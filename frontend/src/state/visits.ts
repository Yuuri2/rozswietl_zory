import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import type { HexId, PositionReading, VisitResult } from '../contracts/types'
import { positionToHex } from '../geo'

export interface VisitTrackerState {
  currentHex: HexId | null
  lastVisit: VisitResult | null
  acceptedVisit: { hex: HexId; at: number } | null
  sendVisit: () => Promise<VisitResult | null>
}

export function useVisits(reading: PositionReading | null): VisitTrackerState {
  const [currentHex, setCurrentHex] = useState<HexId | null>(null)
  const [lastVisit, setLastVisit] = useState<VisitResult | null>(null)
  const [acceptedVisit, setAcceptedVisit] = useState<{ hex: HexId; at: number } | null>(null)
  const latestReading = useRef(reading)
  latestReading.current = reading
  const lastSentHex = useRef<HexId | null>(null)
  const lastSentAt = useRef(0)
  const inFlight = useRef(false)

  const sendVisit = useCallback(async (): Promise<VisitResult | null> => {
    const currentReading = latestReading.current
    if (!currentReading || currentReading.accuracy > 50 || inFlight.current) return null

    const hex = positionToHex(currentReading.lat, currentReading.lng)
    const now = Date.now()
    const changedHex = hex !== lastSentHex.current
    const keptPresent = hex === lastSentHex.current && now - lastSentAt.current >= 60_000
    if (!changedHex && !keptPresent) return null

    inFlight.current = true
    try {
      const result = await api.visit(hex, currentReading.accuracy)
      const sentAt = Date.now()
      lastSentHex.current = hex
      lastSentAt.current = sentAt
      setCurrentHex(hex)
      setLastVisit(result)
      if (result.accepted) setAcceptedVisit({ hex, at: sentAt })
      return result
    } finally {
      inFlight.current = false
    }
  }, [])

  useEffect(() => {
    if (!reading || reading.accuracy > 50) return
    void sendVisit().catch((error: unknown) => console.error('Failed to send visit', error))
  }, [reading, sendVisit])

  useEffect(() => {
    const timer = window.setInterval(
      () => void sendVisit().catch((error: unknown) => console.error('Failed to send visit', error)),
      60_000,
    )
    return () => window.clearInterval(timer)
  }, [sendVisit])

  return { currentHex, lastVisit, acceptedVisit, sendVisit }
}
