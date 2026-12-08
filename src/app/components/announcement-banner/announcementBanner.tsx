"use client"

import Link from "next/link"
import { useEffect, useId, useState } from "react"

// Change this key when posting a new announcement so it shows again for
// people who dismissed the previous one.
const STORAGE_KEY = "announcement-dismissed:points-per-student-2026"

export default function AnnouncementBanner() {
  // Hidden until we know whether this visitor already dismissed it
  const [visible, setVisible] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(STORAGE_KEY) !== "true")
    } catch {
      setVisible(true)
    }
  }, [])

  function dismiss() {
    setVisible(false)
    try {
      localStorage.setItem(STORAGE_KEY, "true")
    } catch {
      // Storage is blocked, so it will show again on the next visit
    }
    document.getElementById("main-content")?.focus({ preventScroll: true })
  }

  if (!visible) return null

  return (
    <section aria-label="Announcement" data-nosnippet className="w-full bg-sky-900 border-b-2 border-b-sky-700 text-slate-100 px-2 sm:px-4 py-2">
      <div className="max-w-screen-xl mx-auto">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-controls={detailsId}
            className="flex-1 flex items-center gap-2 text-left text-sm md:text-base font-bold py-1 hover:text-sky-200"
          >
            <span aria-hidden="true">📣</span>
            <span>A fairer leaderboard: schools are now ranked by points per student</span>
            <span aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}>▾</span>
          </button>
          <button type="button" onClick={dismiss} aria-label="Dismiss announcement" className="px-3 py-1 text-lg rounded hover:bg-sky-800">
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <div id={detailsId} hidden={!expanded} className="text-sm md:text-base text-slate-200 pt-1 pb-2 max-w-3xl">
          <p className="mb-2">
            <strong>Why we changed it:</strong> to make it fairer. Ranking by total points gave bigger schools an advantage because they have more students to earn points. Now schools of every size have a fair chance.
          </p>
          <p className="mb-2">
            <strong>How it works:</strong> a school&apos;s score is its total points divided by the number of students there who have earned points. Students with zero points don&apos;t count, and a school needs at least 5 students with points to be ranked. The school with the most points per student at the end of the event wins.
          </p>
          <p className="mb-2">
            You haven&apos;t lost any points, and your raffle entries work the same way as before.
          </p>
          <Link href="/leaderboard" className="font-bold underline hover:text-sky-200">See the leaderboard</Link>
        </div>
      </div>
    </section>
  )
}
