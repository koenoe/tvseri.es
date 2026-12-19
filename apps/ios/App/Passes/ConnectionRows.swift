import Core
import SwiftUI

/// What isn't connected (spec §1.1: grey is only for those, and they're
/// rows, not passes): one card of rows, each its logo (40, r10), name and
/// status line over a hairline, and a chevron; pressing one opens its
/// sign-in (Plex: makes its URL). A service that can't connect here sits
/// in a card of its own after them, its pill and note under its name.
/// Equal by what the rows draw: a poll's answer that leaves them as they
/// were skips their bodies (`.equatable()` where it's placed).
struct ConnectionRows: View, Equatable {
    let rows: [PassRow]

    nonisolated static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.rows.elementsEqual(rhs.rows) { $0.draws($1) }
    }

    var body: some View {
        let available = rows.filter { !$0.unavailable }
        let unavailable = rows.filter(\.unavailable)
        VStack(alignment: .leading, spacing: Spacing.s12) {
            if !available.isEmpty {
                VStack(spacing: 0) {
                    ForEach(available.indices, id: \.self) { index in
                        let row = available[index]
                        Button(action: row.action) {
                            PassRowLabel(row: row, divider: index > 0)
                        }
                        .buttonStyle(PassPress(scale: 0.98))
                    }
                }
                .settingsCard()
            }
            ForEach(unavailable) { row in
                if row.opens {
                    // Its syncs remembered titles: the row leads to them
                    Button(action: row.action) {
                        PassRowLabel(row: row, divider: false)
                    }
                    .buttonStyle(PassPress(scale: 0.98))
                    .settingsCard()
                } else {
                    PassRowLabel(row: row, divider: false)
                        .settingsCard()
                }
            }
        }
    }
}

/// A row for what isn't connected: a service, or Plex
struct PassRow: Identifiable {
    let id: String
    let name: String
    let logo: PassLogo
    /// "Not connected", or why it can't connect here
    let line: String
    var pill: (ConnectionCard.Pill, ConnectionCard.Colours.Pill)?
    var unavailable = false
    /// It opens its page (the titles its syncs won't match again), even
    /// where it can't connect here
    var opens = false
    let action: () -> Void
    /// What it was made from: an equal one makes the same row and the same
    /// action, so a kept action is never stale
    private var card: ConnectionCard?
    private var plex: PlexCard?

    /// The same row on screen, doing the same (each render makes a new
    /// action closure, so the closures can't be compared)
    nonisolated func draws(_ other: PassRow) -> Bool {
        card == other.card && plex == other.plex && line == other.line && opens == other.opens
    }

    init(card: ConnectionCard, now: Date, opens: Bool = false, action: @escaping () -> Void) {
        id = card.id
        self.opens = opens
        name = card.name
        logo = .url(card.logo)
        unavailable = card.surface == .unavailable
        line = unavailable ? card.note ?? card.status.line(now: now) : card.status.line(now: now)
        pill = card.pill.map { ($0, card.colours.pill) }
        self.action = action
        self.card = card
    }

    init(plex: PlexCard, now: Date, action: @escaping () -> Void) {
        id = "plex"
        name = plex.name
        logo = .mark(.plex)
        line = plex.status.line(now: now)
        self.action = action
        self.plex = plex
    }
}

struct PassRowLabel: View {
    let row: PassRow
    let divider: Bool
    /// Off where the row heads its own page
    var chevron = true

    var body: some View {
        HStack(spacing: Spacing.s16) {
            logo
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: Spacing.s8) {
                    Text(verbatim: row.name)
                        .kitFont(.body)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    if let pill = row.pill {
                        ConnectionPill(pill: pill.0, colours: pill.1)
                    }
                }
                Text(verbatim: row.line)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(row.unavailable ? nil : 1)
                    .fixedSize(horizontal: false, vertical: row.unavailable)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if chevron, !row.unavailable || row.opens {
                GlyphIcon(glyph: .chevronRight13, size: 13)
                    .foregroundStyle(.white.opacity(0.4))
            }
        }
        .padding(.horizontal, Spacing.s16)
        .frame(minHeight: 64)
        .padding(.vertical, row.unavailable ? Spacing.s12 : 0)
        .overlay(alignment: .top) {
            if divider {
                Rectangle()
                    .fill(.white.opacity(0.07))
                    .frame(height: 1)
                    .padding(.leading, Spacing.s16 + 40 + Spacing.s16)
            }
        }
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private var logo: some View {
        switch row.logo {
        case let .url(url): ServiceLogo(logo: url, name: row.name, size: 40, cornerRadius: 10)
        case let .mark(mark): ServiceLogo(mark: mark, size: 40, cornerRadius: 10)
        }
    }
}

/// The stack's end: a 56 row, white/5, r16, that opens How it works in a
/// sheet over the page, as the web's dialog (owner, 19 Dec).
struct HowItWorksRow: View {
    let words: HowItWorks
    let cards: [ConnectionCard]

    @State private var isOpen = false

    var body: some View {
        Button { isOpen = true } label: {
            HStack(spacing: Spacing.s16) {
                GlyphIcon(glyph: .info18, size: 18)
                    .foregroundStyle(.white.opacity(0.8))
                Text(verbatim: words.open)
                    .kitFont(.body)
                    .foregroundStyle(.white)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, Spacing.s20)
            .frame(height: 56)
            .background(.white.opacity(0.05), in: .rect(cornerRadius: 16))
            .contentShape(.rect(cornerRadius: 16))
        }
        .buttonStyle(PassPress(scale: 0.98))
        .sheet(isPresented: $isOpen) { HowItWorksSheet(words: words, cards: cards) }
    }
}
