import Foundation

/// Where a press's writes go: a series page (`SeriesPage`), or `SeriesWriter`
/// for a screen that shows no page (a context menu, a Profile lane). Every
/// press runs through `perform`, so its Undo has one rule wherever it starts.
@MainActor
public protocol MarkWriter: AnyObject, Sendable {
    /// The member's state for the series as shown now; nil before it loads.
    var me: SeriesMe? { get }
    /// False when a write would land on a guessed state (the web's `refuseUnavailable`).
    var canWrite: Bool { get }
    /// True while another press is writing what `plan` writes: a second tap waits its turn.
    func isSaving(_ plan: MarkPlan) -> Bool
    /// Runs a press's writes in order. False, writing nothing, while another
    /// press is writing the same episodes.
    func run(_ plan: MarkPlan) async throws(MarkingFailure) -> Bool
    /// Runs `commands` in order (an Undo); `savedSome` tells a partial save from none.
    @discardableResult
    func applyAll(_ commands: [SeriesMarkCommand]) async throws(MarkingFailure) -> SeriesMe?
    /// The history fresh from the server, for a follow-up's Undo.
    func freshHistory() async throws(LoadError) -> SeriesHistory
}

/// How a press ended, with the Undo that puts back what it changed.
public enum PressOutcome: Sendable, Equatable {
    /// Another press was writing the same episodes: nothing was written.
    case refused
    case saved(undo: [SeriesMarkCommand])
    /// `undo` is empty unless part of it saved (`failure.savedSome`).
    case failed(MarkingFailure, undo: [SeriesMarkCommand])
}

extension MarkWriter {
    /// Runs `plan` and works out its Undo: the plan's own, plus the stop or
    /// wait its writes ended (`SeriesUndo.restoring`). A press that saved
    /// part of its writes gets the plan's Undo too: putting back an episode
    /// the failed part never changed changes nothing.
    public func perform(_ plan: MarkPlan) async -> PressOutcome {
        let before = me
        do throws(MarkingFailure) {
            guard try await run(plan) else { return .refused }
            return .saved(undo: SeriesUndo.restoring(plan.undo, before: before, after: me))
        } catch {
            let undo = error.savedSome ? SeriesUndo.restoring(plan.undo, before: before, after: me) : []
            return .failed(error, undo: undo)
        }
    }
}

/// The writer for a series a screen shows without its page: its writes go
/// straight through the model's per-series chain (`AppModel.applyMutation`).
@MainActor
public final class SeriesWriter: MarkWriter {
    private let model: AppModel
    private let id: Int
    private let region: String

    public init(model: AppModel, id: Int, region: String = Locale.appRegion) {
        self.model = model
        self.id = id
        self.region = region
    }

    public var me: SeriesMe? {
        model.liveSeriesMe[id] ?? model.stored(.seriesMe(id, region: region))
    }

    public var canWrite: Bool { model.phase == .signedIn }

    /// A writer lives for one press; the model's chain orders presses.
    public func isSaving(_ plan: MarkPlan) -> Bool { false }

    public func run(_ plan: MarkPlan) async throws(MarkingFailure) -> Bool {
        try await applyAll(plan.commands)
        return true
    }

    @discardableResult
    public func applyAll(_ commands: [SeriesMarkCommand]) async throws(MarkingFailure) -> SeriesMe? {
        var latest: SeriesMe?
        for command in commands {
            do {
                latest = try await model.applyMutation(id, region: region, command: command)
            } catch {
                throw MarkingFailure(error: error, savedSome: latest != nil)
            }
        }
        return latest
    }

    public func freshHistory() async throws(LoadError) -> SeriesHistory {
        try await model.load(.seriesHistory(id), joining: false)
    }
}
