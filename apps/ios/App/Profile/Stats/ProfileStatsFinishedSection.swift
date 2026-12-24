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
                            frameName: "finished-slice-\(index)"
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
        let route = Self.route(item)
        let shape = RoundedRectangle(cornerRadius: 12)
        let shadeGround = Color(ink: item.backdropColor)

        return NavigationLink(value: route) {
            ZStack(alignment: .bottomLeading) {
                ProfileFullBleedBackdrop(
                    url: item.backdrop,
                    inkColor: item.backdropColor,
                    shadeStops: [
                        .init(color: shadeGround.opacity(0.95), location: 0),
                        .init(color: shadeGround.opacity(0.45), location: 0.65),
                        .init(color: .clear, location: 0.9),
                    ]
                )
                .frame(width: 276, height: 172)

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
            .frame(width: 276, height: 172)
            .background(Color(.groundDeep))
            .clipShape(shape)
            .overlay {
                shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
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
