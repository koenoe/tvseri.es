import Core
import SwiftUI

/// The owner's lanes, in the web's order (`OwnerOverview.tsx`): Almost done,
/// Season ledger, Paused, Out now, Catching up and Coming up (two lanes where
/// the page has the room, `ProfileLaneColumns`), then From your circle. Each lane that didn't decode is its
/// own failed block. Drawn by `ProfileOverviewView` for the owner: the
/// Library's Overview and the profile shell's.
struct ProfileOwnerLanes: View {
    @Bindable var session: ProfileSession
    let owner: ProfileOverview.Owner
    let isDayZero: Bool
    /// A placeholder shaped by the last answer (`ProfileLaneColumns.isKnown`).
    var isKnown = false
    let toast: ToastCenter
    /// The block gap the page sets between From your circle and the lanes.
    let sectionGap: CGFloat
    var onAllInProgress: () -> Void = {}
    var onOpenCalendar: () -> Void = {}
    var onOpenRemote: (SeriesMenuTile, CGRect) -> Void = { _, _ in }
    var onOpenHistory: (SeriesMenuTile) -> Void = { _ in }
    var onRetry: () async -> Void = {}

    var body: some View {
        VStack(alignment: .leading, spacing: sectionGap) {
            ProfileLaneColumns(rule: .owner, isKnown: isKnown) {
                almostDone
                seasonLedger
                paused
                outNow
                catchingUp
                comingUp
            }

            Group {
                if let circle = owner.circle {
                    ProfileFromCircleSection(circle: circle, isDayZero: isDayZero, onOpenRemote: onOpenRemote)
                } else {
                    failed("From your circle")
                }
            }
            .profileLane("owner-lane-circle", isEmpty: false)
        }
    }

    private var almostDone: some View {
        lane("almostDone", isEmpty: owner.almostDone?.items.isEmpty) {
            if let almostDone = owner.almostDone {
                ProfileAlmostDoneLane(
                    almostDone: almostDone,
                    hasUpNext: !(owner.upNext?.items.isEmpty ?? true),
                    isDayZero: isDayZero,
                    toast: toast,
                    onAllInProgress: onAllInProgress
                )
            } else {
                failed("Almost done")
            }
        }
    }

    private var seasonLedger: some View {
        lane("seasonLedger", isEmpty: owner.seasonLedger.map { (session.activeLedger ?? $0.active) == nil }) {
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
    }

    private var paused: some View {
        lane("paused", isEmpty: owner.paused?.items.isEmpty) {
            if let paused = owner.paused {
                ProfilePausedLane(session: session, items: paused.items, isDayZero: isDayZero, toast: toast)
            } else {
                failed("Paused")
            }
        }
    }

    private var outNow: some View {
        lane("outNow", isEmpty: owner.outNow?.items.isEmpty) {
            if let outNow = owner.outNow {
                ProfileOutNowLane(session: session, outNow: outNow, toast: toast, onOpenRemote: onOpenRemote)
            } else {
                failed("Out now")
            }
        }
    }

    private var catchingUp: some View {
        lane("catchingUp", isEmpty: owner.catchingUp?.items.isEmpty) {
            if let catchingUp = owner.catchingUp {
                ProfileCatchingUpLane(
                    catchingUp: catchingUp,
                    isDayZero: isDayZero,
                    toast: toast,
                    onOpenRemote: onOpenRemote
                )
            } else {
                failed("Catching up")
            }
        }
    }

    private var comingUp: some View {
        lane("comingUp", isEmpty: owner.comingUp.map { $0.tickets.isEmpty && $0.later.isEmpty }) {
            if let comingUp = owner.comingUp {
                ProfileComingUpLane(comingUp: comingUp, onOpenCalendar: onOpenCalendar)
            } else {
                failed("Coming up")
            }
        }
    }

    private func lane(_ name: String, isEmpty: Bool?, @ViewBuilder content: () -> some View) -> some View {
        content().profileLane("owner-lane-\(name)", isEmpty: isEmpty)
    }

    /// A lane this build couldn't read: the web's failed block in its place.
    private func failed(_ title: String) -> some View {
        RetryLine(message: "\(title) didn’t load.", minHeight: 120, retry: onRetry)
            .recordsSnapshotFrame("failed-\(title)")
    }
}
