import Foundation
import Observation

/// The one store of the viewer's series (the web's marking store): per
/// series, the server's base and the writes still pending, each series its
/// own `SeriesEntry` so a mark re-renders only the views of that series.
/// Every screen reads it: the series page, Home's lanes, the profile's
/// lanes and Library, Search's badges, the sheets. Writes go through
/// `press`: drawn at once, sent in order per series, and the answer becomes
/// the base, with the toast and the Undo the server worded.
@MainActor
@Observable
public final class SeriesStore {
    /// Created on first ask and kept for the session. Ignored by
    /// observation: a view observes its own series' entry, never the map.
    @ObservationIgnored private var entries: [Int: SeriesEntry] = [:]
    /// The series whose shelves the store knows (`SeriesEntry.library`):
    /// lanes read it to find the entries that may move a series in or out,
    /// so a series appearing here notifies them.
    public private(set) var placed: Set<Int> = []
    @ObservationIgnored private var clock: UInt64 = 0
    @ObservationIgnored private weak var backend: (any SeriesStoreBackend)?
    /// Told whenever a series as drawn changes (Home's prompt hints).
    @ObservationIgnored public var onMe: ((Int, SeriesMe) -> Void)?
    /// Told of every answer: what other screens' own reads now predate.
    @ObservationIgnored public var onAnswer: ((Int, SeriesMarkResult) -> Void)?

    public init(backend: (any SeriesStoreBackend)? = nil) {
        self.backend = backend
    }

    func attach(_ backend: any SeriesStoreBackend) {
        self.backend = backend
        for entry in entries.values { entry.backend = backend }
    }

    /// The series' entry, made on first ask. Skeletons draw placeholder
    /// series with ids of 0 and below: theirs is a blank entry kept nowhere,
    /// so nothing written to it is read back and no lane sees it.
    public func entry(_ id: Int) -> SeriesEntry {
        guard id > 0 else { return SeriesEntry(id: id) }
        if let entry = entries[id] { return entry }
        let entry = SeriesEntry(id: id)
        entry.backend = backend
        entry.onChange = { [weak self, weak entry] in
            guard let self, let entry else { return }
            if let me = entry.me { self.onMe?(entry.id, me) }
            self.notePlacement(of: entry)
        }
        entries[id] = entry
        return entry
    }

    /// The entry if one exists, without making one (a read in a view body
    /// for a series nothing wrote or read).
    public func existing(_ id: Int) -> SeriesEntry? {
        entries[id]
    }

    /// Now on the store's clock: a lanes answer says when it was read
    /// (`lanesAnswered(at:)`).
    public var now: UInt64 { clock }

    // MARK: Reads

    /// Paints what the device kept. A season is kept under the number it
    /// was asked for.
    public func seed(_ id: Int, me: SeriesMe? = nil, season: Season? = nil, number: Int? = nil, history: SeriesHistory? = nil) {
        entry(id).seed(me: me, season: season.map { (number ?? $0.number, $0) }, history: history)
    }

    /// A read's answer, taken unless a write landed since it started
    /// (false): then what the store lacks is read again once writes go quiet.
    @discardableResult
    public func receive(_ id: Int, me: SeriesMe, stamp: SeriesEntry.ReadStamp? = nil) -> Bool {
        entry(id).receive(me: me, stamp: stamp)
    }

    @discardableResult
    public func receive(_ id: Int, season: Season, number: Int? = nil, stamp: SeriesEntry.ReadStamp? = nil) -> Bool {
        entry(id).receive(season: season, as: number ?? season.number, stamp: stamp)
    }

    @discardableResult
    public func receive(_ id: Int, history: SeriesHistory, stamp: SeriesEntry.ReadStamp? = nil) -> Bool {
        entry(id).receive(history: history, stamp: stamp)
    }

    // MARK: Writes

    /// Runs a press: every write drawn at once, sent one at a time behind
    /// the series' earlier writes. A failed write is taken back with the
    /// press's later ones, which are never sent; the writes of other presses
    /// stay drawn. `undoing`: an Undo, whose answers' toasts and Undo are
    /// dropped (the web's Undo has neither).
    @discardableResult
    public func press(_ id: Int, _ plan: MarkPlan, undoing: Bool = false) async -> PressResult {
        await start(id, plan, undoing: undoing).value
    }

    /// `press`, with its writes drawn and queued before this returns: for a
    /// control that must show its new state on the same frame.
    @discardableResult
    public func start(_ id: Int, _ plan: MarkPlan, undoing: Bool = false) -> Task<PressResult, Never> {
        guard id > 0 else { return Task { PressResult(outcome: .refused) } }
        let entry = entry(id)
        guard let backend else { return Task { PressResult(outcome: .failed(savedSome: false)) } }
        guard !entry.isSaving(plan) else { return Task { PressResult(outcome: .refused) } }
        let drawing = PerfSignposts.begin(PerfSignposts.mark)
        entry.beginSaving(plan)
        let press = UUID()
        let sent = plan.inputs.map { input in
            entry.enqueue(input, press: press, clock: { [weak self] in self?.tick() ?? 0 }, backend: backend)
        }
        PerfSignposts.endAfterNextFrame(PerfSignposts.mark, drawing)
        return Task { @MainActor in
            defer {
                entry.endSaving(plan)
                entry.finish(press: press)
            }
            var answers: [(input: SeriesMarkInput, result: SeriesMarkResult)] = []
            var failed = false
            var signedOut = false
            var unread = false
            for (input, task) in zip(plan.inputs, sent) {
                switch await task.value {
                case let .answered(result):
                    answers.append((input, result))
                        onAnswer?(id, result)
                case let .failed(error):
                    failed = true
                    signedOut = signedOut || error.endedSession
                case .savedUnread:
                    unread = true
                case .abandoned:
                    break
                }
            }
            // Each answer's Undo puts back its own write: the newest goes first.
            let undo = undoing ? [] : answers.reversed().flatMap { $0.result.undo ?? [] }
            if signedOut {
                return PressResult(outcome: .signedOut)
            }
            if failed {
                return PressResult(outcome: .failed(savedSome: !answers.isEmpty || unread), undo: undo)
            }
            if unread {
                return PressResult(outcome: .savedUnread, undo: undo)
            }
            let toast = undoing || plan.quiet ? nil : Self.toast(of: answers)
            return PressResult(outcome: .saved, toast: toast, undo: undo)
        }
    }

    /// Posts an answer's Undo back, as its own press.
    @discardableResult
    public func undo(_ id: Int, _ commands: [SeriesMarkCommand]) async -> PressResult {
        await press(id, MarkPlan(commands: commands, refs: []), undoing: true)
    }

    /// The press's one toast: the one its button's command answered, else the last.
    private static func toast(of answers: [(input: SeriesMarkInput, result: SeriesMarkResult)]) -> String? {
        if let worded = answers.first(where: { $0.input.via != nil }) {
            return worded.result.toast?.title
        }
        return answers.last { $0.result.toast != nil }?.result.toast?.title
    }

    // MARK: Lanes

    /// Whether a lane's episode shows watched: as the store draws it (a mark
    /// made anywhere, pending or answered), else as the lane answered (not).
    public func isWatched(_ ref: Episode.Ref, of id: Int) -> Bool {
        entry(id).mark(of: ref)?.isWatched == true
    }

    /// A series' shelves for a lane whose answer was read at `since` (the
    /// store's clock then): what the store knows newer than that, or nil.
    /// A series' shelves as the store draws them; nil when the lanes' own
    /// answer stands. Reads only `placed` and the entry's shelves, so a mark
    /// that moves no shelf notifies no lane.
    public func library(of id: Int) -> LibraryPatch? {
        guard placed.contains(id) else { return nil }
        return entries[id]?.library
    }

    /// A lanes answer (`/home/me`) read when the clock said `clock`: it is
    /// newer than every placement made before, which stop drawing.
    public func lanesAnswered(at clock: UInt64) {
        for entry in entries.values { entry.forgetPlacement(before: clock) }
    }

    private func notePlacement(of entry: SeriesEntry) {
        let known = entry.library != nil
        if known != placed.contains(entry.id) {
            if known { placed.insert(entry.id) } else { placed.remove(entry.id) }
        }
    }

    private func tick() -> UInt64 {
        clock &+= 1
        return clock
    }

    /// What a bulk write (the Library's bar, Stop all) saved, drawn on each
    /// series it touched as the server's own.
    public func bulkSaved(_ command: SeriesMarkCommand, seriesIds: [Int]) {
        let at = tick()
        for id in seriesIds {
            let entry = entry(id)
            entry.commit(command, at: at)
        }
    }

    /// The session ended: nothing of it stays. The entries are emptied in
    /// place: an open page keeps drawing its own.
    public func reset() {
        for entry in entries.values { entry.reset() }
        placed = []
    }
}

extension SeriesStore {
    /// How a press ended, with the toast's words and the Undo.
    public struct PressResult: Sendable, Equatable {
        public enum Outcome: Sendable, Equatable {
            case saved
            /// Another press was writing the same episodes: nothing was written.
            case refused
            /// `savedSome`: an earlier write of the press saved before one failed.
            case failed(savedSome: Bool)
            /// It saved, but the server couldn't read it back: read again, no toast.
            case savedUnread
            /// The session ended under it (the web's `unauthenticated`):
            /// nothing of it stays; ask to sign in, not "Couldn't save".
            case signedOut
        }

        public var outcome: Outcome
        /// The server's words; nil for a quiet press, an Undo, or a write the web says nothing for.
        public var toast: String?
        /// What puts back the writes that saved, newest first.
        public var undo: [SeriesMarkCommand]

        public init(outcome: Outcome, toast: String? = nil, undo: [SeriesMarkCommand] = []) {
            self.outcome = outcome
            self.toast = toast
            self.undo = undo
        }

        public var saved: Bool { outcome == .saved || outcome == .savedUnread }
    }
}
