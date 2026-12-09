import Artwork
import Core
import SwiftUI

/// Web `FirstAndLast` (`firstlast/FirstAndLast.tsx`): two `h: 300` backdrop
/// cards (`1-col` `< md` / `2-col` `>= md`) with top-left glass watch pill,
/// bottom gradient shade, `TitleArt`, `BadgePill(.code)`, episode title, and meta.
struct ProfileStatsFirstAndLastSection: View {
    let firstAndLast: ProfileStats.FirstAndLast

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(title: "First and last")

            if kitWide {
                HStack(alignment: .top, spacing: Spacing.s20) {
                    if let first = firstAndLast.first {
                        momentCard(label: "First watch", moment: first)
                            .frame(maxWidth: .infinity)
                    }
                    if let last = firstAndLast.last {
                        momentCard(label: "Last watch", moment: last)
                            .frame(maxWidth: .infinity)
                    }
                }
            } else {
                VStack(spacing: Spacing.s24) {
                    if let first = firstAndLast.first {
                        momentCard(label: "First watch", moment: first)
                    }
                    if let last = firstAndLast.last {
                        momentCard(label: "Last watch", moment: last)
                    }
                }
            }
        }
    }

    private func momentCard(label: String, moment: ProfileStats.Moment) -> some View {
        let route = SeriesRoute(id: moment.seriesId, source: "profile-stats-moment", color: moment.backdropColor)
        let shape = RoundedRectangle(cornerRadius: 12)
        let shadeGround = Color(ink: moment.backdropColor)
        let artURL = moment.backdrop.isEmpty ? moment.still : moment.backdrop

        return NavigationLink(value: route) {
            ZStack(alignment: .bottomLeading) {
                ProfileFullBleedBackdrop(
                    url: artURL,
                    inkColor: moment.backdropColor,
                    shadeStops: [
                        .init(color: shadeGround.opacity(0.96), location: 0),
                        .init(color: shadeGround.opacity(0.42), location: 0.65),
                        .init(color: .clear, location: 0.85),
                    ]
                )
                .frame(height: 300)
                .frame(maxWidth: .infinity)

                HStack(spacing: Spacing.s6) {
                    GlyphIcon(glyph: .history13, size: 13)
                        .accessibilityHidden(true)
                    Text(label)
                        .kitFont(.caption, weight: .medium)
                }
                .foregroundStyle(.white.opacity(0.85))
                .padding(.horizontal, Spacing.s12)
                .frame(height: 32)
                .background(.ultraThinMaterial, in: .capsule)
                .background(.white.opacity(0.05), in: .capsule)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .padding(Spacing.s16)

                VStack(alignment: .leading, spacing: Spacing.s12) {
                    TitleArt(
                        logo: moment.logo,
                        title: moment.title,
                        variant: .card,
                        box: CGSize(width: kitWide ? 220 : 180, height: kitWide ? 56 : 44),
                        lines: 2
                    )

                    HStack(spacing: Spacing.s8) {
                        BadgePill(text: moment.code, variant: .code(minWidth: 54, height: 24))
                        Text(moment.episodeTitle)
                            .kitFont(.body, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }

                    HStack(spacing: Spacing.s16) {
                        MetaItem(text: moment.dateText, glyph: .calendar13)
                        MetaItem(text: moment.runtimeText, glyph: .clock13)
                    }
                }
                .padding(kitWide ? Spacing.s20 : Spacing.s16)
            }
            .frame(height: 300)
            .clipShape(shape)
            .overlay {
                shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }
}
