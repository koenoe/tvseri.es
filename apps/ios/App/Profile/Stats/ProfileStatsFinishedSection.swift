import Artwork
import Core
import SwiftUI

/// Web `Finished in {year}`: `< md` horizontal `276×172` showcase card strip;
/// `>= md` the profile's one accordion (`SliceAccordion`), as Favourites.
struct ProfileStatsFinishedSection: View {
    let finished: ProfileStats.Finished
    let year: Int

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let shown = Array(finished.items.prefix(6))

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(
                title: "Finished in \(String(year))",
                trailing: {
                    if finished.totalCount > 0 {
                        Text(finished.totalCount.formatted())
                            .kitFont(.bodySm)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
            )

            if kitWide {
                SliceAccordion(count: shown.count) { accordion in
                    ForEach(Array(shown.enumerated()), id: \.element.id) { index, item in
                        ShowSlice(
                            accordion: accordion,
                            index: index,
                            title: item.title,
                            logo: item.logo,
                            backdrop: item.backdrop,
                            backdropColor: item.backdropColor,
                            facts: Self.facts(item),
                            route: Self.route(item),
                            frameName: "finished-slice-\(index)",
                            corner: { EmptyView() },
                            foot: { EmptyView() }
                        )
                    }
                }
            } else {
                ScrollView(.horizontal) {
                    HStack(spacing: 10) {
                        ForEach(shown) { item in
                            phoneCard(item)
                        }
                    }
                    .padding(.horizontal, Spacing.page)
                    .padding(.bottom, Spacing.s4)
                }
                .scrollIndicators(.hidden)
                .padding(.horizontal, -Spacing.page)
            }
        }
    }

    private func phoneCard(_ item: ProfileStats.FinishedItem) -> some View {
        StatsArtCard(
            route: Self.route(item),
            backdrop: item.backdrop,
            color: item.backdropColor,
            width: 276,
            height: 172,
            shade: (foot: 0.95, middle: 0.45, end: 0.9)
        ) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                TitleArt(
                    logo: item.logo,
                    title: item.title,
                    variant: .card,
                    box: CGSize(width: 180, height: 44),
                    lines: 2
                )

                HStack(spacing: Spacing.s12) {
                    MetaItem(text: item.finishedDateText, glyph: .calendar13)
                    MetaItem(text: item.runtimeText, glyph: .clock13)
                }
            }
            .padding(Spacing.s16)
        }
    }

    private static func route(_ item: ProfileStats.FinishedItem) -> SeriesRoute {
        SeriesRoute(id: item.seriesId, source: "profile-stats-finished", color: item.backdropColor)
    }

    /// The web's `finishedFacts`: the seasons and episodes, the day it was
    /// finished and the time it took, each with its icon.
    private static func facts(_ item: ProfileStats.FinishedItem) -> [SliceFact] {
        item.facts.map { fact in
            let glyph: Glyph = switch fact {
            case item.finishedDateText: .complete13
            case item.runtimeText: .clock13
            default: .season13
            }
            return SliceFact(text: fact, glyph: glyph)
        }
    }
}
