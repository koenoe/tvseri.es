import Core
import SwiftUI

/// Today's network Essentials (the web's `EssentialsFrame` and
/// `EssentialsCard`), on the card surface: the kicker with its calendar, the
/// network's wordmark and "Essentials", then its posters with their title
/// and year. Closed and held tall a row of 112 running out at the card's
/// edge and "→ All 86 AMC series" under it; open wide seven across and
/// "All 86 series" as the head's pill.
struct EssentialsCard: View {
    let essentials: Discover.Essentials

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?
    @State private var width: CGFloat = 0

    var body: some View {
        let wide = pose == .wide
        let padding = wide ? Spacing.s24 : Spacing.s20
        VStack(alignment: .leading, spacing: Spacing.s16) {
            head(wide: wide)
            posters(wide: wide, padding: padding)
            if !wide, let route = DiscoverRoute(essentials.target), !essentials.all.isEmpty {
                NavigationLink(value: route) {
                    HStack(spacing: Spacing.s8) {
                        GlyphIcon(glyph: .arrowRight16, size: 14, textStyle: .footnote)
                            .accessibilityHidden(true)
                        Text(verbatim: essentials.all)
                            .kitFont(.meta, weight: .medium)
                            .lineLimit(1)
                    }
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(minHeight: 44)
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
            }
        }
        .padding(padding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cardSurface()
        .clipShape(.rect(cornerRadius: 16))
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .recordsSnapshotFrame("essentials")
    }

    private func head(wide: Bool) -> some View {
        HStack(alignment: .bottom, spacing: Spacing.s24) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(spacing: Spacing.iconGap) {
                    GlyphIcon(glyph: .calendar13, size: 12, textStyle: .caption)
                        .accessibilityHidden(true)
                    Text(verbatim: essentials.kicker)
                        .kitFont(.meta)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.6))
                HStack(spacing: wide ? Spacing.s12 : 10) {
                    mark(wide: wide)
                    Text(verbatim: essentials.title)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                }
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
            }
            Spacer(minLength: 0)
            if wide {
                HubRowLink(label: essentials.pill, target: essentials.target)
            }
        }
    }

    /// The wordmark (17 tall, 20 open wide) opening the network, or its
    /// name without one.
    @ViewBuilder private func mark(wide: Bool) -> some View {
        let height: CGFloat = wide ? 20 : 17
        let label = Group {
            if let logo = essentials.logo, !logo.src.isEmpty {
                LogoMark(network: logo.src, name: essentials.name, alignment: .leading, size: CGSize(width: height * min(max(logo.ratio, 1), 6), height: height))
                    .kitFont(.title3)
                    .modifier(Silhouette(on: logo.silhouette))
                    .opacity(0.95)
            } else {
                Text(verbatim: essentials.name)
                    .kitFont(.title3)
            }
        }
        .foregroundStyle(.white)
        .lineLimit(1)
        if let route = DiscoverRoute(essentials.target) {
            NavigationLink(value: route) { label.frame(minHeight: 44).contentShape(.rect) }
                .buttonStyle(.plain)
                .padding(.vertical, -12)
                .accessibilityLabel(Text(verbatim: "\(essentials.name), all series"))
        } else {
            label
        }
    }

    /// A phone's row runs out at the card's edge; open wide seven across.
    private func posters(wide: Bool, padding: CGFloat) -> some View {
        let gap: CGFloat = wide ? 16 : 10
        let inner = max(0, width - 2 * padding)
        let posterWidth = wide ? max(0, inner - 6 * gap) / 7 : 112
        let shows = wide ? Array(essentials.shows.prefix(7)) : essentials.shows
        let watched = model?.homeViewer.watchedIds ?? []
        return ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: gap) {
                ForEach(shows) { show in
                    VStack(alignment: .leading, spacing: 10) {
                        PosterTile(
                            id: show.id,
                            poster: show.poster,
                            title: show.title,
                            source: "discover-essentials",
                            isWatched: watched.contains(show.id),
                            width: posterWidth,
                            radius: 10
                        )
                        PosterCaption(title: show.title, fact: show.year)
                    }
                    .frame(width: posterWidth)
                }
            }
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.viewAligned(limitBehavior: .never))
        .scrollIndicators(.hidden)
        .scrollDisabled(wide)
        .scrollClipDisabled()
        // To the card's edge on a phone (`-mr-5`).
        .contentMargins(.trailing, wide ? 0 : padding, for: .scrollContent)
        .padding(.trailing, wide ? 0 : -padding)
    }
}
