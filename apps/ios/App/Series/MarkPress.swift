import Core
import SwiftUI

/// Where a press's writes go: a series page (`SeriesPage`, which also
/// moves its wall to Up next), or the store for a screen that shows no page
/// (a context menu, a Profile lane, Home's Remote).
@MainActor
protocol MarkTarget {
    /// False when a write would land on a guessed state (the web's `refuseUnavailable`).
    var canWrite: Bool { get }
    func isSaving(_ plan: MarkPlan) -> Bool
    func press(_ plan: MarkPlan) async -> SeriesStore.PressResult
    func undo(_ commands: [SeriesMarkCommand]) async -> SeriesStore.PressResult
}

extension SeriesPage: MarkTarget {}

/// A series no page shows: its writes go straight to the store.
struct SeriesMarks: MarkTarget {
    let store: SeriesStore
    let id: Int

    var canWrite: Bool { true }
    func isSaving(_ plan: MarkPlan) -> Bool { store.entry(id).isSaving(plan) }
    func press(_ plan: MarkPlan) async -> SeriesStore.PressResult { await store.press(id, plan) }
    func undo(_ commands: [SeriesMarkCommand]) async -> SeriesStore.PressResult { await store.undo(id, commands) }
}

extension AppModel {
    /// The writer for a series a screen shows without its page.
    func marks(_ id: Int) -> SeriesMarks {
        SeriesMarks(store: seriesStore, id: id)
    }
}

/// Runs a press and shows its toast, wherever it starts: the server's words
/// once it saved, with its Undo and the follow-up the press offers ("Mark
/// the N before too", "Use release dates"); every failure says so, a partial
/// save as one (the web's `copy.ts` words) with Try again and the Undo of
/// what saved; a write that met an ended session asks to sign in.
@MainActor
extension MarkTarget {
    /// True once the writes saved; false when they failed, or another press
    /// is still writing the same episodes (nothing is shown then).
    @discardableResult
    func press(_ plan: MarkPlan, toast: ToastCenter?) async -> Bool {
        guard canWrite else {
            toast?.show(MarkingCopy.unavailableMessage, isError: true)
            return false
        }
        guard !isSaving(plan) else { return false }
        let result = await press(plan)
        var undo: (@MainActor () async -> Void)?
        if !result.undo.isEmpty {
            let commands = result.undo
            undo = { @MainActor in await self.runUndo(commands, toast: toast) }
        }
        switch result.outcome {
        case .saved:
            if let words = result.toast {
                var followUp: (@MainActor () async -> Void)?
                if let next = plan.followUp {
                    followUp = { @MainActor in await self.pressFollowUp(next, toast: toast) }
                }
                toast?.show(
                    words,
                    undoLabel: undo == nil ? nil : "Undo",
                    undo: undo,
                    extraLabel: plan.followUp?.label,
                    extra: followUp
                )
            }
            return true
        case .savedUnread:
            return true
        case .refused:
            return false
        case .signedOut:
            toast?.showSignIn()
            return false
        case .failed:
            let message = result.failureMessage ?? MarkingCopy.errorMessage
            // The web's Try again: the same press once more. Part of it
            // saved: its Undo takes that part back.
            let retry: @MainActor () async -> Void = { @MainActor in
                await self.press(plan, toast: toast)
            }
            toast?.show(
                message,
                isError: true,
                undoLabel: MarkingCopy.tryAgainLabel,
                undo: retry,
                extraLabel: undo == nil ? nil : "Undo",
                extra: undo
            )
            return false
        }
    }

    /// A control's action: its press runs, one that can't says why, and one
    /// with nothing to do says nothing (nil: nothing was written).
    @discardableResult
    func press(_ outcome: MarkPlanOutcome, toast: ToastCenter?) -> Task<Bool, Never>? {
        switch outcome {
        case let .run(plan):
            return Task { await press(plan, toast: toast) }
        case let .blocked(message):
            toast?.show(message)
            return nil
        case .nothing:
            return nil
        }
    }

    private func runUndo(_ commands: [SeriesMarkCommand], toast: ToastCenter?) async {
        let result = await undo(commands)
        if result.outcome == .signedOut {
            toast?.showSignIn()
        } else if let message = result.failureMessage {
            toast?.show(message, isError: true)
        }
    }

    private func pressFollowUp(_ followUp: MarkPlan.FollowUp, toast: ToastCenter?) async {
        switch followUp {
        case let .beforeToo(refs):
            await press(.beforeToo(refs), toast: toast)
        case let .releaseDates(refs, seasonNumber, wholeSeries):
            await press(.releaseDates(refs, seasonNumber: seasonNumber, wholeSeries: wholeSeries), toast: toast)
        }
    }
}

/// A wall's mark control was pressed: the episode, and the touch that
/// pressed it (`TouchSpot.info`; nil where the web passes none, the season
/// line), for the press gate.
typealias MarkEpisode = (EpisodeTile, PressGate.Info?) -> Void
