import Core
import SwiftUI

/// A card's header, the web's `AppHeader` on a phone: the logo, the name
/// and the status line, then the state pill on a row of its own. The whole
/// row opens and closes the card.
struct ConnectionCardHeader: View {
    let card: ConnectionCard
    let isOpen: Bool
    let now: Date
    let onToggle: () -> Void

    var body: some View {
        Button(action: onToggle) {
            HStack(alignment: .top, spacing: Spacing.s16) {
                ServiceLogo(logo: card.logo, name: card.name, size: 48)
                    .muted(card.surface == .unavailable)
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text(verbatim: card.name)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                    ConnectionStatusLine(card: card, now: now)
                    if card.pill != nil || card.fact != nil {
                        HStack(spacing: Spacing.s8) {
                            if let pill = card.pill {
                                ConnectionPill(pill: pill, colours: card.colours.pill)
                            }
                            if let fact = card.fact {
                                ConnectionPill(fact: fact)
                            }
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                GlyphIcon(glyph: .chevronRight16, size: 16)
                    .foregroundStyle(.white.opacity(0.6))
                    .rotationEffect(.degrees(isOpen ? 90 : 0))
                    .frame(height: 28)
                    .accessibilityHidden(true)
            }
            .padding(Spacing.s24)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityValue(Text(isOpen ? .expanded : .collapsed))
    }
}
