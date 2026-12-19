import Core
import SwiftUI

/// What Connected apps sends, from the stack and from an opened pass's page,
/// and what it says after. One read after each write (`reload`: the place's
/// own answer). It holds nothing that moves: the bar keeps its Sync now, and
/// through it would keep Settings (18 Dec: every opening leaked).
@MainActor
struct ConnectionWriter {
    let model: AppModel
    let data: SettingsData
    let toast: ToastCenter?
    /// The page's error words ("couldn't reach …")
    let unreachable: String
    let reduceMotion: Bool
    let reload: () async -> Void

    /// Sync now: the answer is read again, so the card shows the run, and
    /// the poll follows it from there.
    func syncNow(_ card: ConnectionCard, scope: SyncScopeChoice?) {
        guard !data.syncing.contains(card.id) else { return }
        data.syncing.insert(card.id)
        Task {
            defer { data.syncing.remove(card.id) }
            do throws(LoadError) {
                try await model.syncConnection(card.id, scope: scope)
                await reload()
            } catch {
                failed(error)
            }
        }
    }

    /// Disconnect, then the server's toast; Undo (when it also left Your
    /// services) puts it back where it stood. `leaving`: its page closed
    /// before anything there changes
    func disconnect(_ card: ConnectionCard, removeFromServices: Bool, leaving: @escaping () async -> Void) {
        Task {
            do throws(LoadError) {
                let reply = try await model.disconnectConnection(card.id, removeFromServices: removeFromServices)
                // The toast as the write lands; the answer reads on under it
                showToast(reply, card: card)
                await leaving()
                withAnimation(reduceMotion ? nil : PassMotion.move) { data.disconnected(card.id) }
                await reload()
                if reply.removedAt != nil { await data.loadServices(model) }
            } catch {
                failed(error)
            }
        }
    }

    /// Undo only when the answer offers it and says where the service stood
    private func showToast(_ reply: ConnectionDisconnected, card: ConnectionCard) {
        guard let label = reply.toast.undo, let at = reply.removedAt else {
            toast?.show(reply.toast.title, isError: false)
            return
        }
        toast?.show(reply.toast.title, isError: false, undoLabel: label) {
            await keep(card, at: at)
        }
    }

    private func keep(_ card: ConnectionCard, at: Int) async {
        do throws(LoadError) {
            try await model.keepConnectionService(card.id, at: at)
            await reload()
            await data.loadServices(model)
        } catch {
            failed(error)
        }
    }

    /// Forget's row leaves at once and comes back, with the error, if the
    /// server refused (the web's `ServiceNotThisShow`)
    func forget(_ item: ConnectionDetail.NotThisShow.Item, card: ConnectionCard) {
        guard let before = data.connectionDetails[card.id] else { return }
        data.forgot(item.seriesId, title: item.title, service: card.id)
        data.startsWrite(card.id)
        Task {
            defer { data.endsWrite(card.id) }
            do throws(LoadError) {
                try await model.forgetNotThisShow(card.id, seriesId: item.seriesId, title: item.title)
            } catch {
                data.restore(item, from: before, service: card.id)
                failed(error)
            }
        }
    }

    /// Plex's own; `leaving`, with its disconnect's answer, as above
    func plex(leaving: @escaping () async -> Void = {}) -> PlexWriter {
        PlexWriter(model: model, toast: toast, unreachable: unreachable) { reply in
            if reply.plex?.state == PlexCard.State.none { await leaving() }
            withAnimation(reduceMotion ? nil : PassMotion.move) { data.plexWritten(reply) }
            await reload()
        }
    }

    func failed(_ error: LoadError) {
        if error.endedSession {
            toast?.showSignIn()
        } else {
            toast?.show(unreachable, isError: true)
        }
    }
}
