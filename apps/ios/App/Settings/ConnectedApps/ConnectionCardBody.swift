import Core
import SwiftUI

/// What an open card holds: the steps and Connect while it isn't connected,
/// else the connected body.
struct ConnectionCardBody: View {
    let card: ConnectionCard
    let now: Date
    let actions: ConnectionCardActions

    var body: some View {
        if card.connected {
            ConnectionConnectedBody(card: card, now: now, actions: actions)
        } else {
            ConnectionIdleBody(name: card.name, steps: card.steps) { actions.connect(nil) }
        }
    }
}

/// A card that isn't connected (the web's `ServiceIdleBody`): the steps the
/// server words for the app, then Connect.
struct ConnectionIdleBody: View {
    let name: String
    let steps: [String]
    let connect: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if !steps.isEmpty {
                NumberedSteps(lines: steps)
            }
            Button(action: connect) {
                HStack(spacing: CapsuleSize.md.iconGap) {
                    GlyphIcon(glyph: .plug18, textStyle: .subheadline)
                    Text(verbatim: String(localized: .connectName(name)))
                }
            }
            .buttonStyle(.primaryCapsule(.md, leadingIcon: true))
        }
    }
}
