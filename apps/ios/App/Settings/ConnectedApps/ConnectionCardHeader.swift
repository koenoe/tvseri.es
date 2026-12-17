import Core
import SwiftUI

/// A card's header, the web's `AppHeader`: the logo, the name and the
/// status line, and the pills trailing in the same row where they fit (open
/// wide); where they don't (closed, held tall), under the name, as the
/// web's phone layout. The whole row opens and closes the card (DESIGN.md:
/// no "Open" button), its chevron turning.
struct ConnectionCardHeader: View {
    let card: ConnectionCard
    let isOpen: Bool
    let now: Date
    let onToggle: () -> Void

    var body: some View {
        Button(action: onToggle) {
            ViewThatFits(in: .horizontal) {
                row(pillsBeside: true)
                row(pillsBeside: false)
            }
            .padding(Spacing.s24)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityValue(Text(isOpen ? .expanded : .collapsed))
    }

    private func row(pillsBeside: Bool) -> some View {
        HStack(alignment: pillsBeside ? .center : .top, spacing: Spacing.s16) {
            ServiceLogo(logo: card.logo, name: card.name, size: 48)
                .muted(card.surface == .unavailable)
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Text(verbatim: card.name)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                ConnectionStatusLine(card: card, now: now)
                if !pillsBeside { pills }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if pillsBeside {
                pills.fixedSize()
            }
            GlyphIcon(glyph: .chevronRight16, size: 16)
                .foregroundStyle(.white.opacity(0.6))
                .rotationEffect(.degrees(isOpen ? 90 : 0))
                .frame(height: 28)
                .accessibilityHidden(true)
        }
    }

    @ViewBuilder
    private var pills: some View {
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
}
