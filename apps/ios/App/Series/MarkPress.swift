import Core
import SwiftUI

/// Runs a planned press on a series page and shows its toast: Undo puts
/// back exactly what the press changed, the follow-up ("Mark the N before
/// too", "Use release dates") is a press of its own, and every failure says
/// so, a partial save as one (the web's `copy.ts` words).
@MainActor
extension SeriesPage {
    /// Returns true once the writes saved; false when they failed or another
    /// press is still writing the same episodes.
    @discardableResult
    func press(
        _ plan: MarkPlan,
        toast: ToastCenter?,
        willUndo: (@MainActor () -> Void)? = nil,
        afterUndo: (@MainActor () async -> Void)? = nil
    ) async -> Bool {
        // Nothing writes against a guessed state (the web's refuseUnavailable).
        if meFailed {
            toast?.show(MarkingCopy.unavailableMessage, isError: true)
            return false
        }
        do {
            guard try await run(plan) else { return false }
        } catch {
            toast?.show(error)
            return false
        }
        var undoAction: (@MainActor () async -> Void)?
        if !plan.undo.isEmpty {
            undoAction = {
                willUndo?()
                await self.runUndo(plan, toast: toast, then: afterUndo)
            }
        }
        var followUpAction: (@MainActor () async -> Void)?
        if let followUp = plan.followUp {
            followUpAction = {
                await self.pressFollowUp(followUp, toast: toast, willUndo: willUndo, afterUndo: afterUndo)
            }
        }
        toast?.show(
            plan.message,
            undoLabel: undoAction == nil ? nil : "Undo",
            undo: undoAction,
            extraLabel: plan.followUp?.label,
            extra: followUpAction
        )
        return true
    }

    /// Shows a toast whose Undo runs `undo`, for writes that aren't a
    /// `MarkPlan` (lists, prefs); a failed Undo says so.
    func showUndoable(_ message: String, undo: [SeriesMarkCommand], toast: ToastCenter?) {
        guard !undo.isEmpty else {
            toast?.show(message)
            return
        }
        let plan = MarkPlan(refs: [], commands: [], undo: undo, message: message)
        toast?.show(message, undoLabel: "Undo") { await self.runUndo(plan, toast: toast, then: nil) }
    }

    private func runUndo(_ plan: MarkPlan, toast: ToastCenter?, then: (@MainActor () async -> Void)?) async {
        do {
            try await applyAll(plan.undo)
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
