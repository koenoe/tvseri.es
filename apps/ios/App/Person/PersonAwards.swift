import Core
import SwiftUI

/// The web's Awards: up to four families on a lane, each its count, name
/// and where it was won; "All 87 ›" opens every award. Closed and held
/// tall two by two, open wide four across with the lane's dividers (the
/// middle one on the fold). One family alone takes the whole lane.
struct PersonAwardsSection: View {
    let awards: PersonPage.Awards
    let retry: () async -> Void
    let onAll: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if let more = awards.more {
                SectionHeader(verbatim: String(localized: .personAwards), style: .section) {
                    HeadLink(title: more, action: onAll)
                }
            } else {
                SectionHeader(title: .personAwards)
            }
            if awards.state == .failed {
                SectionFailedSlot(title: String(localized: .personAwards), height: 168, inset: false, retry: retry)
            } else {
                lane
            }
        }
    }

    @ViewBuilder private var lane: some View {
        let across = pose == .wide ? 4 : 2
        let rows = stride(from: 0, to: awards.cards.count, by: across).map { Array(awards.cards[$0..<min($0 + across, awards.cards.count)]) }
        Grid(alignment: .topLeading, horizontalSpacing: Spacing.s16, verticalSpacing: Spacing.s20) {
            ForEach(Array(rows.enumerated()), id: \.offset) { _, cards in
                GridRow {
                    ForEach(Array(cards.enumerated()), id: \.offset) { index, card in
                        AwardCard(card: card)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .overlay(alignment: .leading) {
                                if pose == .wide, index > 0 {
                                    Rectangle()
                                        .fill(.white.opacity(0.08))
                                        .frame(width: 1)
                                        .offset(x: -Spacing.s8)
                                        .accessibilityHidden(true)
                                }
                            }
                    }
                }
            }
        }
        .padding(Spacing.s20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .laneSurface()
    }
}

private struct AwardCard: View {
    let card: PersonPage.Card

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            Text(verbatim: "\(card.count)")
                .kitFont(.numeral)
                .monospacedDigit()
                .foregroundStyle(.white)
            Text(verbatim: card.label)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white)
                .lineLimit(2)
            Text(verbatim: card.detail)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(1)
        }
        .accessibilityElement(children: .combine)
    }
}

/// Every award, won then nominated (`GET /api/app/person/:id/awards`, read
/// when the sheet opens): its count line, then each award with the work and
/// the year. One body for the sheet, the closed card and the inspector.
struct PersonAwardsBody: View {
    let personID: Int
    var inset: CGFloat = Spacing.s20

    @Environment(AppModel.self) private var model
    @State private var answer: PersonAwards?
    @State private var failed = false

    var body: some View {
        ScrollView {
            Group {
                if let answer = answer ?? model.cached(.personAwards(personID)) {
                    list(answer)
                } else if failed {
                    RetryLine(message: .personAwardsUnavailable, detail: nil, look: .row) {
                        await load()
                    }
                } else {
                    ghost
                }
            }
            .padding(.horizontal, inset)
            .padding(.top, Spacing.s16)
            .padding(.bottom, Spacing.s32)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollBounceBehavior(.basedOnSize)
        .scrollIndicators(.hidden)
        .task { await load() }
    }

    private func list(_ answer: PersonAwards) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            if !answer.counts.isEmpty {
                // The SideSheet's description: meta /60.
                Text(verbatim: answer.counts)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
            group(.personAwardsWon, answer.won)
            group(.personAwardsNominated, answer.nominated)
        }
    }

    @ViewBuilder
    private func group(_ title: LocalizedStringResource, _ awards: [PersonAwards.Award]) -> some View {
        if !awards.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(title)
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .foregroundStyle(.white.opacity(0.8))
                    .accessibilityAddTraits(.isHeader)
                ForEach(Array(awards.enumerated()), id: \.offset) { _, award in
                    VStack(alignment: .leading, spacing: 0) {
                        Text(verbatim: award.award)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                            .fixedSize(horizontal: false, vertical: true)
                        // The work and the year as the web's `MetaRow`, 12 apart.
                        let items = [
                            award.work.isEmpty ? nil : MetaItem(text: award.work, glyph: .show13),
                            award.year.isEmpty ? nil : MetaItem(text: award.year, glyph: .calendar13),
                        ].compactMap { $0 }
                        if !items.isEmpty {
                            MetaRow(items: items, spacing: Spacing.s12)
                        }
                    }
                    .accessibilityElement(children: .combine)
                }
            }
        }
    }

    private var ghost: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            GhostLine(.meta, width: .fraction(0.5))
            ForEach(0..<6, id: \.self) { _ in
                GhostText(token: .bodySm, lines: 2)
            }
        }
        .ghostPulse()
    }

    private func load() async {
        failed = false
        failed = await model.loadPage(.personAwards(personID), showing: answer) { answer = $0 } != nil
    }
}
