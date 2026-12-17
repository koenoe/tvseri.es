import Core
import SwiftUI

/// A card's header, the web's `AppHeader`: the logo, the name and the
/// status line, and the pills trailing in the same row where they fit (open
/// wide); where they don't (closed, held tall), under the name, as the
/// web's phone layout. The whole row opens and closes the card (DESIGN.md:
/// no "Open" button), its chevron turning. A service's card and Plex's.
struct ConnectionCardHeader: View {
    let head: ConnectionHead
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
            logo
                .muted(head.surface == .unavailable)
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Text(verbatim: head.name)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                ConnectionStatusLine(status: head.status, brand: head.colours.brand, now: now)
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

    private var logo: ServiceLogo {
        switch head.logo {
        case let .url(url): ServiceLogo(logo: url, name: head.name, size: 48)
        case let .mark(mark): ServiceLogo(mark: mark, size: 48)
        }
    }

    @ViewBuilder
    private var pills: some View {
        if head.pill != nil || head.fact != nil {
            HStack(spacing: Spacing.s8) {
                if let pill = head.pill {
                    ConnectionPill(pill: pill, colours: head.colours.pill)
                }
                if let fact = head.fact {
                    ConnectionPill(fact: fact)
                }
            }
        }
    }
}

/// What a card's header draws: a service's card or Plex's
struct ConnectionHead {
    enum Logo {
        /// The provider's logo, from the answer
        case url(String)
        /// A mark the web draws inline (Plex), generated from its component
        case mark(BrandMark)
    }

    let logo: Logo
    let name: String
    let status: ConnectionCard.Status
    let colours: ConnectionCard.Colours
    let surface: ConnectionCard.Surface
    let pill: ConnectionCard.Pill?
    let fact: ConnectionCard.Fact?

    init(card: ConnectionCard) {
        logo = .url(card.logo)
        name = card.name
        status = card.status
        colours = card.colours
        surface = card.surface
        pill = card.pill
        fact = card.fact
    }

    init(plex: PlexCard) {
        logo = .mark(.plex)
        name = plex.name
        status = plex.status
        colours = plex.colours
        surface = plex.surface
        pill = plex.pill
        fact = nil
    }
}
