import Core
import Observation
import SwiftUI

/// Saves the member's services and region as Settings' Streaming services
/// and the welcome's services step both do: a change shows at once and
/// saves; the API's answer replaces it and a refusal puts the last one
/// back. One per screen, so its write counters belong to that screen.
@MainActor
@Observable
final class ServicesEditor {
    /// True while a newly picked region's providers are being fetched.
    private(set) var switchingRegion = false
    /// The newest services write: an older one's answer never lands over it.
    @ObservationIgnored private var writes = 0
    /// The last selection confirmed by the server: what a failed concurrent
    /// write rolls back to, instead of an unconfirmed optimistic selection.
    @ObservationIgnored private var heldSelected: [StreamingService]?
    /// Region picks in flight (the web's `useRegion`): the card shows a pick
    /// at once, and quick picks settle on the latest one the server took.
    @ObservationIgnored private var regions: SaveLedger<String>?
    /// The page for the region the server holds: what a failed pick goes
    /// back to.
    @ObservationIgnored private var heldPage: SettingsServices?

    /// Shows `next` at once and saves it; the list the API kept replaces
    /// it, and a refusal puts the last confirmed one back.
    func save(
        _ next: [StreamingService],
        data: SettingsData,
        model: AppModel,
        toast: ToastCenter?,
        message: String?,
        onSaved: (@MainActor () async -> Void)? = nil
    ) {
        guard let before = data.services?.selected, before != next else { return }
        if heldSelected == nil { heldSelected = before }
        writes += 1
        let ticket = writes
        withAnimation(.snappy(duration: 0.24)) { data.services?.selected = next }
        if let message {
            toast?.show(message, undoLabel: String(localized: .undo), undo: { self.save(before, data: data, model: model, toast: toast, message: nil, onSaved: onSaved) })
        }
        Task {
            do {
                let kept = try await model.saveWatchProviders(next.map(\.id))
                model.profileStore.recordWatchesOn(kept)
                model.profileStore.notifyLibraryChanged()
                heldSelected = kept.services
                guard ticket == writes else { return }
                data.services?.selected = kept.services
                heldSelected = nil
                await onSaved?()
            } catch {
                guard ticket == writes else { return }
                let rollback = heldSelected ?? before
                heldSelected = nil
                withAnimation(.snappy(duration: 0.24)) { data.services?.selected = rollback }
                Self.failed(error, toast: toast)
            }
        }
    }

    // MARK: Region

    /// Shows the pick at once, toasts it with Undo and saves it; the new
    /// region's services arrive with the answer. A failed save goes back to
    /// the region the server holds and says so.
    func choose(
        _ code: String,
        announce: Bool,
        data: SettingsData,
        model: AppModel,
        toast: ToastCenter?,
        onSaved: (@MainActor () async -> Void)? = nil
    ) {
        guard let page = data.services else { return }
        var ledger = regions ?? SaveLedger(page.region.code)
        let previous = ledger.wanted
        guard code != previous else { return }
        if regions == nil { heldPage = page }
        let sent = ledger.want { _ in code }
        regions = ledger
        switchingRegion = true
        let name = page.countries.first { $0.code == code }?.name ?? code
        withAnimation(.snappy(duration: 0.24)) {
            data.services?.region.code = code
            data.services?.region.name = name
        }
        if announce {
            toast?.show(String(localized: .regionChosen(name)), undoLabel: String(localized: .undo), undo: {
                self.choose(previous, announce: false, data: data, model: model, toast: toast, onSaved: onSaved)
            })
        }
        Task {
            var answer: SettingsServices?
            do {
                answer = try await model.changeRegion(code)
            } catch {
                Self.failed(error, toast: toast)
            }
            guard var ledger = regions else { return }
            let held = ledger.settle(sent.seq, ok: answer != nil, kept: answer?.region.code)
            regions = ledger
            if let answer, held == answer.region.code { heldPage = answer }
            // Every pick answered: the page for the region the server holds.
            guard ledger.wanted == held, let page = heldPage else { return }
            withAnimation(.snappy(duration: 0.24)) { data.services = page }
            // Settled: the next pick starts from the page as it is then
            // (a reorder since included).
            regions = nil
            heldPage = nil
            switchingRegion = false
            if answer != nil {
                await onSaved?()
            }
        }
    }

    /// A write that failed: "Couldn't save", or the ended session's sign in.
    static func failed(_ error: any Error, toast: ToastCenter?) {
        if (error as? LoadError)?.endedSession == true {
            toast?.showSignIn()
        } else {
            toast?.show(String(localized: .saveFailed), isError: true)
        }
    }
}
