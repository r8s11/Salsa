\# │ Opportunity                                      │ Evidence                                                                                                                                 │

├───┼──────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤

│ 1 │ Backfill handoff evidence for done prerequisites │ Done-but-unevidenced: 114, 123, 125, 131, 132, 168 (“no positive handoff evidence”); no tracker row: 57, 58, 59, 66, 76, 107, 150. These │

│   │ — cheapest unlock, zero new builds               │ alone gate 133, 136, 137, 164… Same verify-and-backfill pattern used this week for 79/87/89/91                                           │

├───┼──────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤

│ 2 │ Stage-gate the depth-26 chain                    │ 257→263 is depth 26; awards 239–256 similar. All todo, all downstream of unproven board value (236 metrics → 237 continue/pause).        │

│   │                                                  │ Parking 239–263 until 237 passes removes ~25 tasks of false “open” weight                                                                │

├───┼──────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤

│ 3 │ Attack human-input roots, not their dependents   │ 126 blocked on 169 (real pilot evidence) → 127 → 128 → 136/138. 94 → 95/96. Scene Board: 203 interviews, 226 consent pilot, 208          │

│   │                                                  │ membership. 15 tasks carry human-input class; each root silently blocks 3–7 below it                                                     │

├───┼──────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤

│ 4 │ Re-run the Dec-11 dependency audit               │ 187→170 edges then; now 217 edges, ~100 tasks added since never classified. Expect administrative/historical edges in 257–427 range,     │

│   │                                                  │ especially fan-ins (92 needs 9, 217 needs 8, 183 needs 7)                                                                                │

├───┼──────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤

│ 5 │ Stop hand-mirroring [phases.md](http://phases.md)                    │ Header still says “Through session 195 / 35 todo”; reality: ids to 427, 145 tasks >195, 194 open. 831 lines / 331 rows incl.             │

│   │                                                  │ unreconciled SS-001…090 appendix (SS-007 already = 158). Generate summary from backlog.yaml; archive or SS→session-map the appendix      │

├───┼──────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤

│ 6 │ Parked-but-todo hubs poison counts               │ 177 (fan-in ×7) and 175 (×5) are parked-track yet status todo, gating 178–194. Mark the parked track held as a block, or unpark          │

│   │                                                  │ deliberately — current state mixes “won’t start” with “blocked”                                                                          │

├───┼──────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤

│ 7 │ Prioritize the 78-ready queue                    │ Ready grew 4 → 78, mostly no-prerequisite growth/content (289, 312–318, 336…). Core release chain 136–142→110 still blocked behind       │

│   │                                                  │ #1/#3. Rank ready by outcome so content doesn’t crowd out release                                                                        │

├───┼──────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤

│ 8 │ Clear stale reservations                         │ 6 blocked on model restriction (e.g. 134 reserved Sol). Release or reassign; each is a silent stall                                      │

└───┴──────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

Single biggest lever: #1 + #3 roots (125/131/132 evidence backfill, 107 tracker row, 169 pilot evidence, 94 capture) — fixing ~8 root tasks unblocks more downstream work than starting any new

session.

