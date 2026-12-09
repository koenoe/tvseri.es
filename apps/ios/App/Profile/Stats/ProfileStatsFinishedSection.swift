import Artwork
import Core
import SwiftUI

/// Web `Finished in {year}`: `< md` horizontal `276×172` showcase card strip;
/// `>= md` vertical slice accordion (`h: 300` expanded, `h: 56` collapsed strips).
struct ProfileStatsFinishedSection: View {
    let finished: ProfileStats.Finished
    let year: Int

    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var openIndex = 0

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
                VStack(spacing: Spacing.s8) {
                    ForEach(Array(shown.enumerated()), id: \.element.id) { index, item in
                        accordionSlice(item, index: index, open: openIndex == index)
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
        let route = SeriesRoute(id: item.seriesId, source: "profile-stats-finished", color: item.backdropColor)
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

    @ViewBuilder
    private func accordionSlice(_ item: ProfileStats.FinishedItem, index: Int, open: Bool) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let shadeGround = Color(ink: item.backdropColor)

        if open {
            let route = SeriesRoute(id: item.seriesId, source: "profile-stats-finished", color: item.backdropColor)
            NavigationLink(value: route) {
                ZStack(alignment: .bottomLeading) {
                    ProfileFullBleedBackdrop(
                        url: item.backdrop,
                        inkColor: item.backdropColor,
                        shadeStops: [
                            .init(color: shadeGround.opacity(0.95), location: 0),
                            .init(color: shadeGround.opacity(0.45), location: 0.65),
                            .init(color: .clear, location: 0.88),
                        ]
                    )
                    .frame(height: 300)
                    .frame(maxWidth: .infinity)

                    VStack(alignment: .leading, spacing: Spacing.s12) {
                        TitleArt(
                            logo: item.logo,
                            title: item.title,
                            variant: .card,
                            box: CGSize(width: 220, height: 56),
                            lines: 2
                        )

                        HStack(spacing: Spacing.s12) {
                            MetaItem(text: item.finishedDateText, glyph: .calendar13)
                            MetaItem(text: item.runtimeText, glyph: .clock13)
                            ForEach(item.facts.prefix(2), id: \.self) { fact in
                                MetaItem(text: fact, glyph: nil)
                            }
                        }
                    }
                    .padding(Spacing.s20)
                }
                .frame(height: 300)
                .frame(maxWidth: .infinity)
                .background(Color(.groundDeep))
                .clipShape(shape)
                .overlay { shape.strokeBorder(.white.opacity(0.1), lineWidth: 1) }
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)
        } else {
            Button {
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.25)) {
                    openIndex = index
                }
            } label: {
                ZStack {
                    ProfileFullBleedBackdrop(
                        url: item.backdrop,
                        inkColor: item.backdropColor,
                        brightness: -0.2,
                        overlayOpacity: 0.55,
                        shadeStops: [.init(color: .clear, location: 0)]
                    )
                    .frame(height: 56)
                    .frame(maxWidth: .infinity)

                    HStack {
                        Text(item.title)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white.opacity(0.9))
                        Spacer(minLength: 0)
                        Text(item.finishedDateText)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.65))
                    }
                    .padding(.horizontal, Spacing.s20)
                }
                .frame(height: 56)
                .frame(maxWidth: .infinity)
                .background(Color(.groundDeep))
                .clipShape(shape)
                .overlay { shape.strokeBorder(.white.opacity(0.1), lineWidth: 1) }
            }
            .buttonStyle(.plain)
        }
    }
}
