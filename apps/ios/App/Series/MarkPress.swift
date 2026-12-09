import Core
import SwiftUI

/// Runs a planned press and shows its toast, wherever it starts (a series
/// page, a context menu, a Profile lane): the toast and its Undo show the
/// moment the press starts, as the web's do, and a failure swaps in its
/// error. Undo puts back exactly what the press changed, with the stop or
/// wait it ended (`MarkWriter.perform`); the follow-up ("Mark the N before
/// too", "Use release dates") is a press of its own; every failure says so,
/// a partial save as one (the web's `copy.ts` words) with its Undo.
@MainActor
extension MarkWriter {
    /// Returns true once the writes saved; false when they failed, or another
    /// press is still writing the same episodes (nothing is shown then).
    @discardableResult
    func press(
        _ plan: MarkPlan,
        toast: ToastCenter?,
        willUndo: (@MainActor () -> Void)? = nil,
        afterUndo: (@MainActor () async -> Void)? = nil
    ) async -> Bool {
        // Nothing writes against a guessed state (the web's refuseUnavailable).
        guard canWrite else {
            toast?.show(MarkingCopy.unavailableMessage, isError: true)
            return false
        }
        // Checked before the toast shows: a second tap on episodes still saving does nothing.
        guard !isSaving(plan) else { return false }
        // Starts the writes now, so the double-tap guard is taken before anything else runs.
        let write = Task.immediate { await self.perform(plan) }
        if let message = plan.message {
            var undo: (@MainActor () async -> Void)?
            if !plan.undo.isEmpty {
                undo = { @MainActor in
                    guard case let .saved(undo) = await write.value else { return }
                    willUndo?()
                    await self.runUndo(undo, toast: toast, then: afterUndo)
                }
            }
            var followUp: (@MainActor () async -> Void)?
            if let next = plan.followUp {
                followUp = { @MainActor in
                    guard case .saved = await write.value else { return }
                    await self.pressFollowUp(next, toast: toast, willUndo: willUndo, afterUndo: afterUndo)
                }
            }
            toast?.show(
                message,
                undoLabel: undo == nil ? nil : "Undo",
                undo: undo,
                extraLabel: plan.followUp?.label,
                extra: followUp
            )
        }
        switch await write.value {
        case .saved:
            return true
        case .refused:
            return false
        case let .failed(failure, undo):
            if undo.isEmpty {
                toast?.show(failure)
            } else {
                // Part of it saved: its Undo takes that part back.
                toast?.show(failure.message, isError: true, undoLabel: "Undo") {
                    willUndo?()
                    await self.runUndo(undo, toast: toast, then: afterUndo)
                }
            }
            return false
        }
    }

    private func runUndo(
        _ undo: [SeriesMarkCommand],
        toast: ToastCenter?,
        then: (@MainActor () async -> Void)?
    ) async {
        do {
            try await applyAll(undo)
        } catch {
            toast?.show(error)
        }
        await then?()
    }

    private func pressFollowUp(
        _ followUp: MarkPlan.FollowUp,
        toast: ToastCenter?,
        willUndo: (@MainActor () -> Void)?,
        afterUndo: (@MainActor () async -> Void)?
    ) async {
        switch followUp {
        case let .beforeToo(refs):
            await press(.beforeToo(refs), toast: toast, afterUndo: afterUndo)
        case let .releaseDates(refs, what):
            // The records as the first press left them, so Undo goes back to those.
            guard let now = try? await freshHistory() else {
                toast?.show(MarkingCopy.unavailableMessage, isError: true)
                return
            }
            await press(.releaseDates(now.states(of: refs), what: what), toast: toast, afterUndo: afterUndo)
        }
    }
}

extension ToastCenter {
    /// A press that didn't all save: the web's words, as an error.
    func show(_ failure: MarkingFailure) {
        show(failure.message, isError: true)
    }
}
