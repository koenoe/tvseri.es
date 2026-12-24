import Core
import SwiftUI

/// A service's sign-in under way, and the one whose sign-in just linked: its
/// pass is issued at once, until the answer has it
struct ConnectionLinking {
    struct Service: Identifiable {
        let card: ConnectionCard
        let signIn: ConnectionCard.SignIn
        var id: String { card.id }
    }

    var connecting: Service?
    var linked: String?

    mutating func connect(_ card: ConnectionCard) {
        guard let signIn = card.signIn else { return }
        connecting = Service(card: card, signIn: signIn)
    }
}

/// The sign-in (`ConnectionSignInSheet`), from a row, a pass or a pass's
/// page. Full screen, over the place's own sheet: one sheet at a time, and a
/// sign-in wants the room
struct ConnectionSignInCover: ViewModifier {
    @Binding var linking: ConnectionLinking
    /// The sheet's own Done
    let done: String
    let writer: ConnectionWriter

    func body(content: Content) -> some View {
        content.fullScreenCover(item: $linking.connecting) { service in
            ConnectionSignInSheet(
                service: service.id,
                signIn: service.signIn,
                done: done,
                unreachable: writer.unreachable
            ) { outcome in
                ended(service.id, outcome)
            }
        }
    }

    /// The sign-in closed (its page's data went with it): a link reads the
    /// answer again; a session that ended under the link asks to sign in.
    private func ended(_ service: String, _ outcome: ConnectionSignIn.Outcome) {
        // Not another service's, opened since a closed one's link landed
        if linking.connecting?.id == service { linking.connecting = nil }
        switch outcome {
        case .linked:
            // The card stays open on its first sync's How far back and
            // Sync now, as the web's opens on a link still to sync. In
            // Settings its pass is issued at once, "Connecting…" until
            // the answer read again has it
            withAnimation(writer.reduceMotion ? PassMotion.reducedIn : PassMotion.hero) { linking.linked = service }
            Task {
                await writer.reload()
                withAnimation(writer.reduceMotion ? nil : PassMotion.move) { linking.linked = nil }
            }
        case .cancelled:
            break
        case let .failed(error):
            writer.failed(error)
        }
    }
}
