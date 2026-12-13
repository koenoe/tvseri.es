import Core
import Foundation
import Observation

/// A service's sign-in over the shell: what the one overlay presenter shows
/// (`ShellSheet.connectionSignIn`) and what its forms share across a fold —
/// the sign-in's order of things (`ConnectionSignIn`, under test) and the
/// page itself.
@MainActor
@Observable
final class ConnectionSignInTarget: Identifiable, Equatable {
    let id = UUID()
    let session: ConnectionSignIn
    /// Alive across the forms: the same page in each
    let page: ConnectionWebPage
    /// Told once the sign-in ended, by whichever form shows it
    @ObservationIgnored var finished: (@MainActor (ConnectionSignIn.Outcome) -> Void)?
    /// Each page that landed: ends the read's wait
    @ObservationIgnored private(set) var settles = 0
    /// The sign-in's run: one, whoever shows the page
    @ObservationIgnored private var running: Task<Void, Never>?

    init(card: ConnectionCard, scope: ConnectionScope?) {
        session = ConnectionSignIn(card: card, scope: scope)
        page = ConnectionWebPage(service: card.id)
        page.onSettle = { [weak self] in self?.settles += 1 }
    }

    static func == (lhs: ConnectionSignInTarget, rhs: ConnectionSignInTarget) -> Bool {
        lhs.id == rhs.id
    }

    /// "Connect Netflix", or "Sync Disney+" for a manual-sync service's Sync now.
    var title: String {
        String(localized: session.scope == nil ? .connectName(session.name) : .syncName(session.name))
    }

    /// Shows the page: the run starts once, from the sign-in itself and not
    /// from a form's own task, so a fold (a form going away) never cuts off
    /// a code being minted or a link being made. The code is minted, the
    /// page opens, and while the member signs in the page is read — a
    /// cookie's every few seconds, a storage's less often, since its read
    /// may renew the token; at once when a page lands. Ends when the link is
    /// made or the member leaves.
    func show(model: AppModel) {
        guard running == nil else { return }
        running = Task { [weak self] in await self?.run(model: model) }
    }

    /// Done: the page is read now, and "not signed in" is said only now,
    /// never while the member may still be signing in.
    func done(model: AppModel) async {
        await session.look(model: model, reader: read, pressed: true)
        if let outcome = session.outcome {
            finished?(outcome)
        }
    }

    /// Try again after a refusal: a code that ran out is minted anew, and the
    /// page is read once more.
    func retry(model: AppModel) async {
        await session.retry(model: model, reader: read)
        if let outcome = session.outcome {
            finished?(outcome)
        }
    }

    /// The member backed out: the page closes at once. A link already on
    /// its way is left to land (the card shows what the server got).
    func cancel(model: AppModel) {
        session.cancel(model: model)
        finished?(.cancelled)
    }

    private func run(model: AppModel) async {
        await session.start(model: model)
        if let outcome = session.outcome {
            finished?(outcome)
            return
        }
        guard let url = session.url else { return }
        page.show(url)
        while !Task.isCancelled, session.outcome == nil, session.stage == .signingIn {
            if session.userAgent == nil {
                session.userAgent = await page.userAgent()
            }
            await session.look(model: model, reader: read, pressed: false)
            if session.outcome != nil || session.stage != .signingIn { break }
            await waitForNextRead()
        }
        if let outcome = session.outcome {
            finished?(outcome)
        }
    }

    private func read() async -> ConnectionSessionRead? {
        guard let reading = session.code?.signIn.reading else { return nil }
        return await page.read(reading)
    }

    /// Until the next read: two seconds for a cookie's, ten for a storage's
    /// (its read may renew the token), or a page landing, whichever is first.
    private func waitForNextRead() async {
        let storage: Bool = if case .storage = session.code?.signIn.reading { true } else { false }
        let until = Date.now.addingTimeInterval(storage ? 10 : 2)
        let before = settles
        while Date.now < until, settles == before, !Task.isCancelled {
            try? await Task.sleep(for: .milliseconds(400))
        }
    }
}
