import Core
import Testing
@testable import tvseries

/// What a press and its Undo say, whatever the server answers.
@MainActor
struct MarkPressTests {
    /// Saves each press and answers each Undo with `undone`.
    private struct Target: MarkTarget {
        let undone: SeriesStore.PressResult.Outcome

        var canWrite: Bool { true }
        func isSaving(_ plan: MarkPlan) -> Bool { false }
        func press(_ plan: MarkPlan) async -> SeriesStore.PressResult {
            SeriesStore.PressResult(outcome: .saved, toast: "Marked S01E01", undo: plan.commands)
        }
        func undo(_ commands: [SeriesMarkCommand]) async -> SeriesStore.PressResult {
            SeriesStore.PressResult(outcome: undone)
        }
    }

    private static let plan = MarkPlan.date([Episode.Ref(seasonNumber: 1, episodeNumber: 1)], when: .now, choice: .now)

    /// The session ended between a press and its Undo: the tap did nothing
    /// and said nothing.
    @Test func anUndoAfterTheSessionEndedAsksToSignIn() async throws {
        let toast = ToastCenter()
        #expect(await Target(undone: .signedOut).press(Self.plan, toast: toast))
        let action = toast.current?.actions.first { $0.label == "Undo" }
        let undo = try #require(action?.run)
        await undo()
        #expect(toast.current?.message == MarkingCopy.signInMessage)
    }

    @Test func aControlThatCantPressSaysWhy() {
        let toast = ToastCenter()
        let target = Target(undone: .saved)
        #expect(target.press(.nothing, toast: toast) == nil)
        #expect(toast.current == nil)
        #expect(target.press(.blocked(message: "Not aired yet"), toast: toast) == nil)
        #expect(toast.current?.message == "Not aired yet")
    }
}
