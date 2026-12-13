import Core
import SwiftUI

/// What an open card does; the page wires each to the model.
struct ConnectionCardActions {
    /// Connect, or a manual-sync service's Sync now: the service's sign-in
    /// page. `scope` is a first sync's How far back (nil: a link alone).
    var connect: (ConnectionScope?) -> Void = { _ in }
    /// Any other service's Sync now: `scope` is a first sync's How far back
    /// (nil: Everything, or no first sync to scope).
    var sync: (ConnectionScope?) async -> Void = { _ in }
    /// `removingFromServices` takes the service out of Your services too
    var disconnect: (_ removingFromServices: Bool) async -> Void = { _ in }
    /// A page of the website, opened in the browser (the review list)
    var openWeb: (String) -> Void = { _ in }
}

/// A service's card (the web's `AppCard` over its `ServicePanel`): a header
/// — the tile, the name and its status, the state pill and the Open/Hide
/// toggle, whose press is the whole row — and under it a body that folds
/// open. One card is open at a time.
struct ConnectionCardView: View {
    let card: ConnectionCard
    let isOpen: Bool
    /// The clock its moments are worded on
    let now: Date
    var actions = ConnectionCardActions()
    let onToggle: () -> Void

    @Environment(\.kitWide) private var wide
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var brand: ServiceBrand { card.brand }

    var body: some View {
        VStack(spacing: 0) {
            header
            if isOpen {
                ConnectionCardBody(card: card, now: now, actions: actions)
                    .padding(.horizontal, Spacing.cardPadLarge)
                    .padding(.bottom, Spacing.cardPadLarge)
                    .transition(reduceMotion ? .opacity : .move(edge: .top).combined(with: .opacity))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background { ServiceCardSurface(brand: brand, isLive: card.isLive) }
        .clipShape(.rect(cornerRadius: 20))
    }

    // MARK: Header

    /// The header is the toggle (the web's `AppToggle`, whose reach is the
    /// whole row): one button, saying the card — its name, how its sync
    /// stands, its pill — and what pressing it does. One row from the web's
    /// second column; on a phone the name and status over the pills and the
    /// toggle.
    private var header: some View {
        Button(action: onToggle) {
            Group {
                if wide {
                    HStack(spacing: Spacing.s16) {
                        tile
                        nameAndStatus
                        pills
                        toggle
                    }
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s12) {
                        HStack(spacing: Spacing.s16) {
                            tile
                            nameAndStatus
                        }
                        HStack(spacing: Spacing.s6) {
                            pills
                            Spacer(minLength: 0)
                            toggle
                        }
                    }
                }
            }
            .padding(Spacing.cardPadLarge)
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(.rect)
        }
        // A press shows as the row's fill, as a menu row's does
        .buttonStyle(.menuRow)
    }

    private var tile: some View {
        ServiceTile(card: card, brand: brand)
    }

    private var nameAndStatus: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(verbatim: card.name)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .lineLimit(1)
            HStack(alignment: .top, spacing: Spacing.s8) {
                statusMark
                    .frame(width: 8, height: 8)
                    .padding(.top, 5)
                    .accessibilityHidden(true)
                statusText
                    .kitFont(.meta)
                    .monospacedDigit()
                    // White only while it syncs as it should
                    .foregroundStyle(card.statusStrong ? AnyShapeStyle(.white) : AnyShapeStyle(.white.opacity(0.6)))
                    // On a phone never two lines: the open card says the rest (the largest sizes wrap)
                    .lineLimit(wide || typeSize.isAccessibilitySize ? nil : 1)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// The status line's words; a moment follows them when the card has one.
    private var statusText: Text {
        let moment = RelativeDate.moment(epochMs: card.statusAt, now: now, style: .at, zone: .current) ?? ""
        return Text(verbatim: card.statusText + moment)
    }

    /// A plain ring, the brand's dot while it receives, a dashed one while
    /// it waits (`AppStatus`). The words beside it say the same.
    @ViewBuilder private var statusMark: some View {
        let ring = Color.white.opacity(0.5)
        switch card.mark {
        case .receiving:
            Circle().fill(.ghostless(brand.dot))
        case .waiting:
            Circle().strokeBorder(ring, style: StrokeStyle(lineWidth: 1.5, dash: [2, 2]))
        case .plain, .unknown:
            Circle().strokeBorder(ring, lineWidth: 1.5)
        }
    }

    /// The state pill, and a manual-sync service's fact.
    private var pills: some View {
        FlowLayout(spacing: Spacing.s6, lineSpacing: Spacing.s6) {
            if let pill = card.pill {
                ConnectionPill(pill, brand: brand)
            }
            if card.manualSync {
                ConnectionPill(.manualSyncOnly, look: .fact, brand: brand)
            }
        }
    }

    /// Open/Hide (the web's `AppToggle`): a 32 pt tonal capsule with a 13 pt
    /// label and the chevron, turned when the card is open.
    private var toggle: some View {
        HStack(spacing: Spacing.s6) {
            Text(isOpen ? .hide : .open)
            GlyphIcon(glyph: .chevronDown16, weight: .semibold)
                .rotationEffect(.degrees(isOpen ? 180 : 0))
                .accessibilityHidden(true)
        }
        .kitFont(.bodySm, weight: .medium, size: 13, lineHeight: 18)
        .foregroundStyle(.white)
        .padding(.horizontal, Spacing.s12)
        .frame(minHeight: 32)
        .background(.white.opacity(0.08), in: .capsule)
        .animation(reduceMotion ? nil : .snappy(duration: 0.25), value: isOpen)
    }
}
