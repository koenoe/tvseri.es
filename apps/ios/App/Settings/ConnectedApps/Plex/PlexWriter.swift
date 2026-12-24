import Core
import UIKit

/// Plex's writes (the web's `usePlexSettings`, `CreatePlexUrl` and
/// `PlexAccountActions`): each answers the card again, put in place at
/// once; a refusal says so. The URL is read only for Show and Copy and
/// handed back, never kept here.
@MainActor
struct PlexWriter {
    let model: AppModel
    let toast: ToastCenter?
    /// The page's error words ("couldn't reach …")
    let unreachable: String?
    /// The answer in place, then the place's own answer read again
    let apply: (PlexReply) async -> Void

    /// Create my Plex URL, or New URL; `said` is the card's own toast. The
    /// card as it is then, nil when it couldn't be
    func create(said: String) async -> PlexCard? {
        await write(said: said) { () throws(LoadError) in try await model.createPlexURL() }?.plex
    }

    func disconnect(said: String) async -> Bool {
        await write(said: said) { () throws(LoadError) in try await model.disconnectPlex() } != nil
    }

    /// Pause, its toast with Undo; Undo sends the other value back,
    /// untoasted (the web's `setPaused`)
    func pause(_ paused: Bool, words: PlexCard.Options.Pause, undoable: Bool = true) async -> Bool {
        let done = await write(said: nil) { () throws(LoadError) in try await model.updatePlex(paused: paused) } != nil
        if done, undoable {
            toast?.show(paused ? words.paused : words.resumed, isError: false, undoLabel: words.undo) {
                _ = await pause(!paused, words: words, undoable: false)
            }
        }
        return done
    }

    /// Whose plays count: an account a play named, or nil for everyone
    func only(_ accountId: Int?) async -> Bool {
        await write(said: nil) { () throws(LoadError) in try await model.updatePlex(onlyAccountId: .some(accountId)) } != nil
    }

    /// The whole URL, read as Show or Copy asks; nil, with the field's
    /// words, when it couldn't be
    func url(failed words: String) async -> String? {
        do throws(LoadError) {
            return try await model.plexURL()
        } catch {
            if error.endedSession { toast?.showSignIn() } else { toast?.show(words, isError: true) }
            return nil
        }
    }

    /// The URL on the pasteboard, this device's only: a token anyone can
    /// mark episodes with stays off Universal Clipboard
    func copy(_ url: String, words: PlexCard.URLField.Words) {
        UIPasteboard.general.setItems([["public.utf8-plain-text": url]], options: [.localOnly: true])
        toast?.show(words.copied, isError: false)
    }

    private func write(said: String?, _ send: () async throws(LoadError) -> PlexReply) async -> PlexReply? {
        do throws(LoadError) {
            let reply = try await send()
            if let said { toast?.show(said, isError: false) }
            await apply(reply)
            return reply
        } catch {
            if error.endedSession {
                toast?.showSignIn()
            } else if let unreachable {
                toast?.show(unreachable, isError: true)
            }
            return nil
        }
    }
}
