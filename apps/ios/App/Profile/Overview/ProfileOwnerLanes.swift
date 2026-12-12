import Core
import SwiftUI

/// The owner's lanes, in the web's order (`OwnerOverview.tsx`): Almost done,
/// Season ledger and Paused beside Out now, Catching up and Coming up (one
/// `ProfileLanePair`: side by side where the page has the room, stacked
/// otherwise), then From your circle. Each lane that didn't decode is its
/// own failed block. Drawn by `ProfileOverviewView` for the owner: the
/// Library's Overview and the profile shell's.
struct ProfileOwnerLanes: View {
    @Bindable var session: ProfileSession
    let owner: ProfileOverview.Owner
    let isDayZero: Bool
    let toast: ToastCenter
    /// The block gap the page sets between From your circle and the lanes.
    let sectionGap: CGFloat
    var onAllInProgress: () -> Void = {}
    var onOpenCalendar: () -> Void = {}
    var onOpenRemote: (Int, String, String, String, String, CGRect) -> Void = { _, _, _, _, _, _ in }
    var onOpenHistory: (Int, String, String, String, String) -> Void = { _, _, _, _, _ in }
    var onRetry: () async -> Void = {}

    var body: some View {
        VStack(alignment: .leading, spacing: sectionGap) {
            ProfileLanePair(stackSpacing: Spacing.s20, name: "lanes") {
                VStack(alignment: .leading, spacing: Spacing.s20) {
                    leadingLanes
                }
            } trailing: {
                VStack(alignment: .leading, spacing: Spacing.s20) {
                    trailingLanes
                }
            }

            lane("circle") {
                if let circle = owner.circle {
                    ProfileFromCircleSection(circle: circle, isDayZero: isDayZero, onOpenRemote: onOpenRemote)
                } else {
                    failed("From your circle")
                }
            }
        }
    }

    @ViewBuilder private var leadingLanes: some View {
        let hasUpNext = !(owner.upNext?.items.isEmpty ?? true)
        lane("almostDone") {
            if let almostDone = owner.almostDone {
                ProfileAlmostDoneLane(
                    session: session,
                    almostDone: almostDone,
                    hasUpNext: hasUpNext,
                    isDayZero: isDayZero,
                    toast: toast,
                    onAllInProgress: onAllInProgress
                )
            } else {
                failed("Almost done")
            }
        }
        lane("seasonLedger") {
            if let ledger = owner.seasonLedger {
                ProfileSeasonLedgerLane(
                    session: session,
                    ledger: ledger,
                    isDayZero: isDayZero,
                    toast: toast,
                    onOpenHistory: onOpenHistory
                )
            } else {
                failed("Season ledger")
            }
        }
        lane("paused") {
            if let paused = owner.paused {
                ProfilePausedLane(session: session, items: paused.items, isDayZero: isDayZero, toast: toast)
            } else {
                failed("Paused")
            }
        }
    }

    @ViewBuilder private var trailingLanes: some View {
        lane("outNow") {
            if let outNow = owner.outNow {
                ProfileOutNowLane(session: session, outNow: outNow, toast: toast, onOpenRemote: onOpenRemote)
            } else {
                failed("Out now")
            }
        }
        lane("catchingUp") {
            if let catchingUp = owner.catchingUp {
                ProfileCatchingUpLane(
                    session: session,
                    catchingUp: catchingUp,
                    isDayZero: isDayZero,
                    toast: toast,
                    onOpenRemote: onOpenRemote
                )
            } else {
                failed("Catching up")
            }
        }
        lane("comingUp") {
            if let comingUp = owner.comingUp {
                ProfileComingUpLane(comingUp: comingUp, onOpenCalendar: onOpenCalendar)
            } else {
                failed("Coming up")
            }
        }
    }

    /// One lane, its frame named for the tests (`owner-lane-{name}`).
    private func lane(_ name: String, @ViewBuilder content: () -> some View) -> some View {
        // Every lane fills its column, so a stack has one right edge.
        content()
            .frame(maxWidth: .infinity, alignment: .leading)
            .recordsSnapshotFrame("owner-lane-\(name)")
    }

    /// A lane this build couldn't read: the web's failed block in its place.
    private func failed(_ title: String) -> some View {
        RetryLine(message: "\(title) didn’t load.", minHeight: 120, retry: onRetry)
            .recordsSnapshotFrame("failed-\(title)")
    }
}
