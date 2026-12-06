import Core
import SwiftUI

/// The episode's words: the series' logo, where it sits ("Season 4 ·
/// Episode 1 of 10"), its title, date, length and rating, the overview, and
/// the credits. Open wide the facts take the left display and the credits
/// the right, the fold as the gutter.
struct EpisodeDetails: View {
    let series: Series
    let episode: Episode

    @Environment(\.pose) private var pose

    var body: some View {
        ScrollView {
            FoldPanes(stackSpacing: Spacing.s32) {
                facts
            } trailing: {
                CreditsRoll(credits: episode.credits)
            }
            .padding(.horizontal, Spacing.s24)
            .padding(.top, pose == .wide ? Spacing.s48 : 160)
            .padding(.bottom, Spacing.s32)
        }
        .scrollIndicators(.hidden)
    }

    private var facts: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            if !series.art.logo.isEmpty {
                Picture(series.art.logo, .logo)
                    .frame(width: 122, height: 20, alignment: .leading)
                    .accessibilityLabel(series.title)
            }
            HStack(spacing: Spacing.s16) {
                MetaItem(text: episode.season, symbol: "square.stack")
                MetaItem(text: episode.position, symbol: "tag")
            }
            Text(episode.title)
                .kitFont(.title1)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            HStack(spacing: Spacing.s16) {
                if !episode.airDateText.isEmpty { MetaItem(text: episode.airDateText, symbol: "calendar") }
                if !episode.runtime.isEmpty { MetaItem(text: episode.runtime, symbol: "clock") }
                MetaItem(text: episode.rating.text, symbol: "star", color: .white.opacity(episode.rating.rated ? 0.6 : 0.4))
            }
            if !episode.description.isEmpty {
                Text(episode.description)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, Spacing.s4)
            }
        }
    }
}

/// The credits as the web's roll, in text: each role's heading, then the
/// people, a character beside each actor.
private struct CreditsRoll: View {
    let credits: [Episode.Credit]

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            ForEach(Array(credits.enumerated()), id: \.offset) { _, credit in
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text(credit.role.uppercased())
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))
                        .accessibilityAddTraits(.isHeader)
                    Grid(alignment: .leadingFirstTextBaseline, horizontalSpacing: Spacing.s16, verticalSpacing: Spacing.s6) {
                        ForEach(credit.people) { person in
                            GridRow {
                                Text(person.name)
                                    .kitFont(.bodySm)
                                    .foregroundStyle(.white)
                                Text(person.role)
                                    .kitFont(.bodySm)
                                    .foregroundStyle(.white.opacity(0.6))
                            }
                            .accessibilityElement(children: .combine)
                        }
                    }
                }
            }
        }
    }
}
