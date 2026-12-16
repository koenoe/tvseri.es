import Foundation
import Observation

/// A screen's Streaming services page, as the editor changes it (Settings'
/// `SettingsData`, the welcome's services step).
@MainActor
public protocol ServicesPageHolding: AnyObject, Sendable {
    var services: SettingsServices? { get set }
}

/// The two writes the editor sends: the member's services (what the API
/// kept, in order) and their region (the new region's page).
public struct ServicesWrites: Sendable {
    public var saveServices: @MainActor @Sendable ([Int]) async throws(LoadError) -> [StreamingService]
    public var changeRegion: @MainActor @Sendable (String) async throws(LoadError) -> SettingsServices

    public init(
        saveServices: @escaping @MainActor @Sendable ([Int]) async throws(LoadError) -> [StreamingService],
        changeRegion: @escaping @MainActor @Sendable (String) async throws(LoadError) -> SettingsServices
    ) {
        self.saveServices = saveServices
        self.changeRegion = changeRegion
    }

    /// The model's writes: a services save also tells the profile, which
    /// shows them and reads its pages again.
    public static func model(_ model: AppModel) -> ServicesWrites {
        ServicesWrites(
            saveServices: { [weak model] (ids: [Int]) throws(LoadError) -> [StreamingService] in
                guard let model else { throw .api(.transport(.cancelled)) }
                let kept = try await model.saveWatchProviders(ids)
                model.profileStore.recordWatchesOn(kept)
                model.profileStore.notifyLibraryChanged()
                return kept.services
            },
            changeRegion: { [weak model] (code: String) throws(LoadError) -> SettingsServices in
                guard let model else { throw .api(.transport(.cancelled)) }
                return try await model.changeRegion(code)
            }
        )
    }
}

/// What the screen shows around a write: its animation, a toast with Undo,
/// and a failed save's message. The app's (SwiftUI, its toasts); none in tests.
public struct ServicesFeedback: Sendable {
    public var animate: @MainActor @Sendable (_ change: () -> Void) -> Void
    public var announce: @MainActor @Sendable (_ message: String, _ undo: @escaping @MainActor @Sendable () -> Void) -> Void
    public var failed: @MainActor @Sendable (LoadError) -> Void

    public init(
        animate: @escaping @MainActor @Sendable (_ change: () -> Void) -> Void = { $0() },
        announce: @escaping @MainActor @Sendable (_ message: String, _ undo: @escaping @MainActor @Sendable () -> Void) -> Void = { _, _ in },
        failed: @escaping @MainActor @Sendable (LoadError) -> Void = { _ in }
    ) {
        self.animate = animate
        self.announce = announce
        self.failed = failed
    }
}

/// Saves the member's services and region as Settings' Streaming services
/// and the welcome's services step both do (the web's `useSelectedServices`
/// and `useRegion`): a change shows at once and saves; once every save has
/// answered, the page shows what the server holds, the latest successful
/// save's list (`SaveLedger`), or the one before them all when every save
/// failed. One per screen, so its saves in flight belong to that screen.
@MainActor
@Observable
public final class ServicesEditor {
    /// True while a newly picked region's providers are being fetched.
    public private(set) var switchingRegion = false
    /// Services saves in flight, and the list before the first of them.
    @ObservationIgnored private var selections: (ledger: SaveLedger<[StreamingService]>, start: [StreamingService])?
    /// Region picks in flight: the card shows a pick at once, and quick
    /// picks settle on the latest one the server took.
    @ObservationIgnored private var regions: SaveLedger<String>?
    /// The page for the region the server holds: what a failed pick goes
    /// back to.
    @ObservationIgnored private var heldPage: SettingsServices?

    public init() {}

    /// Shows `next` at once and saves it (with `message`'s toast and its
    /// Undo). `onSaved` runs once every save has answered and the server's
    /// list differs from the one before them. The returned task is the
    /// save's (tests await it).
    @discardableResult
    public func save(
        _ next: [StreamingService],
        on page: some ServicesPageHolding,
        writes: ServicesWrites,
        feedback: ServicesFeedback,
        message: String?,
        onSaved: (@MainActor () async -> Void)? = nil
    ) -> Task<Void, Never>? {
        guard let before = page.services?.selected, before != next else { return nil }
        var batch = selections ?? (ledger: SaveLedger(before), start: before)
        let sent = batch.ledger.want { _ in next }
        selections = batch
        feedback.animate { page.services?.selected = next }
        if let message {
            feedback.announce(message) { [weak self] in
                self?.save(before, on: page, writes: writes, feedback: feedback, message: nil, onSaved: onSaved)
            }
        }
        return Task {
            var kept: [StreamingService]?
            do throws(LoadError) {
                kept = try await writes.saveServices(next.map(\.id))
            } catch {
                feedback.failed(error)
            }
            guard var batch = selections else { return }
            let held = batch.ledger.settle(sent.seq, ok: kept != nil, kept: kept)
            selections = batch
            guard batch.ledger.isSettled else { return }
            selections = nil
            if page.services?.selected != held {
                feedback.animate { page.services?.selected = held }
            }
            if held != batch.start {
                await onSaved?()
            }
        }
    }

    // MARK: Region

    /// Shows the pick at once (with `message`'s toast and its Undo) and
    /// saves it; the new region's services arrive with the answer. Once
    /// every pick has answered the page is the one for the region the server
    /// holds, so a failed pick goes back to it. `onSaved` runs when the
    /// latest pick was saved.
    @discardableResult
    public func choose(
        _ code: String,
        on page: some ServicesPageHolding,
        writes: ServicesWrites,
        feedback: ServicesFeedback,
        message: String?,
        onSaved: (@MainActor () async -> Void)? = nil
    ) -> Task<Void, Never>? {
        guard let shown = page.services else { return nil }
        var ledger = regions ?? SaveLedger(shown.region.code)
        let previous = ledger.wanted
        guard code != previous else { return nil }
        if regions == nil { heldPage = shown }
        let sent = ledger.want { _ in code }
        regions = ledger
        switchingRegion = true
        let name = shown.countryName(code)
        feedback.animate {
            page.services?.region.code = code
            page.services?.region.name = name
        }
        if let message {
            feedback.announce(message) { [weak self] in
                self?.choose(previous, on: page, writes: writes, feedback: feedback, message: nil, onSaved: onSaved)
            }
        }
        return Task {
            var answer: SettingsServices?
            do throws(LoadError) {
                answer = try await writes.changeRegion(code)
            } catch {
                feedback.failed(error)
            }
            guard var ledger = regions else { return }
            let held = ledger.settle(sent.seq, ok: answer != nil, kept: answer?.region.code)
            regions = ledger
            if let answer, held == answer.region.code { heldPage = answer }
            guard ledger.isSettled, let settled = heldPage else { return }
            // Settled: the next pick starts from the page as it is then
            // (a reorder since included).
            regions = nil
            heldPage = nil
            switchingRegion = false
            feedback.animate { page.services = settled }
            if answer != nil {
                await onSaved?()
            }
        }
    }
}

extension SettingsServices {
    /// A country's name in the region picker's list; its code when the list
    /// doesn't name it.
    public func countryName(_ code: String) -> String {
        countries.first { $0.code == code }?.name ?? code
    }
}
