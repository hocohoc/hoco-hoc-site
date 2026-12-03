"use client"

import { useEffect, useState } from "react";
import Hero from "./components/hero/hero";
import StatsCounter from "./components/stats-counter/statsCounter";
import { LiveStats, onStatsChange } from "./services/statsService";
import AboutSection from './components/about/about';
import Faq from './components/faq/faq';
import Prizes from './components/prizes/prizes';
import Team from './components/team/team';
import Sponsors from "./components/sponsors/sponsors";

export default function Home() {
  const [stats, setStats] = useState<LiveStats | null>(null)
  const [statsStatus, setStatsStatus] = useState<"loading" | "ready" | "unavailable">("loading")

  useEffect(() => {
    const timeout = window.setTimeout(() => setStatsStatus("unavailable"), 10000)
    const unsub = onStatsChange((live) => {
      window.clearTimeout(timeout)
      setStats(live)
      setStatsStatus("ready")
    }, () => {
      window.clearTimeout(timeout)
      setStatsStatus("unavailable")
    })
    return () => { window.clearTimeout(timeout); unsub() }
  }, [])

  return (
    <div className="flex flex-col bg-black">
      <Hero />
      <div className="bg-slate-900" id="about" >
        <AboutSection></AboutSection>
      </div>
      <StatsCounter status={statsStatus} liveStats={stats} className="w-full" />
      <div className="bg-slate-900">
        <Prizes></Prizes>
      </div>
      <div className="bg-black" id="team">
        <Team></Team>
      </div>
      <div className="bg-gray-900" id="faq" >
        <Faq></Faq>
      </div>
      <div>
        <Sponsors />
      </div>
    </div>
  );
}