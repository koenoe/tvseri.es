import Core
import SwiftUI

/// The owner's lanes, in the web's order (`OwnerOverview.tsx`): Almost done,
/// Season ledger, Paused, Out now, Catching up and Coming up (the empty ones
/// last, two lanes where the page has the room: `ProfileLaneColumns`), then
/// From your circle.
struct ProfileOwnerLanes: View {
    let session: ProfileSession
    let owner: ProfileOverview.Owner
    let isDayZero: Bool
    /// A placeholder shaped by the last answer (`ProfileLaneColumns.isKnown`).
    var isKnown = false
    /// The block gap the page sets between From your circle and the lanes.
    let sectionGap: CGFloat
    let onAllInProgress: () -> Void
    let onOpenCalendar: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: sectionGap) {
            ProfileLaneColumns(rule: .owner, isKnown: isKnown, openings: session.overviewOpenings) {
                OverviewPart(title: "Almost done", value: owner.almostDone, session: session) {
                    ProfileAlmostDoneLane(
                        almostDone: $0,
                        hasUpNext: !(owner.upNext?.items.isEmpty ?? true),
                        isDayZero: isDayZero,
                        onAllInProgress: onAllInProgress
                    )
                }
                .profileLane("owner-lane-almostDone", isEmpty: owner.almostDone?.items.isEmpty)

                OverviewPart(title: "Season ledger", value: owner.seasonLedger, session: session) {
                    ProfileSeasonLedgerLane(session: session, ledger: $0, isDayZero: isDayZero)
                }
                .profileLane("owner-lane-seasonLedger", isEmpty: owner.seasonLedger.map { (session.activeLedger ?? $0.active) == nil })

                OverviewPart(title: "Paused", value: owner.paused, session: session) {
                    ProfilePausedLane(session: session, items: $0.items, isDayZero: isDayZero)
                }
                .profileLane("owner-lane-paused", isEmpty: owner.paused?.items.isEmpty)

                OverviewPart(title: "Out now", value: owner.outNow, session: session) {
                    ProfileOutNowLane(region: session.region, outNow: $0)
                }
                .profileLane("owner-lane-outNow", isEmpty: owner.outNow?.items.isEmpty)

                OverviewPart(title: "Catching up", value: owner.catchingUp, session: session) {
                    ProfileCatchingUpLane(catchingUp: $0, isDayZero: isDayZero)
                }
                .profileLane("owner-lane-catchingUp", isEmpty: owner.catchingUp?.items.isEmpty)

                OverviewPart(title: "Coming up", value: owner.comingUp, session: session) {
                    ProfileComingUpLane(comingUp: $0, onOpenCalendar: onOpenCalendar)
                }
                .profileLane("owner-lane-comingUp", isEmpty: owner.comingUp.map { $0.tickets.isEmpty && $0.later.isEmpty })
            }

            OverviewPart(title: "From your circle", value: owner.circle, session: session) {
                ProfileFromCircleSection(circle: $0, isDayZero: isDayZero)
            }
            .profileLane("owner-lane-circle", isEmpty: false)
        }
    }
}
