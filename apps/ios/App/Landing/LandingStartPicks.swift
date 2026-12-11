import Core
import SwiftUI

/// Where to start (the web's `WhereToStart` below 1024): a card a pick,
/// stacked 12 apart (24 open wide). The poster left (72, 96 open wide; 16
/// and 24 from the words), then the kicker, the title, its facts (a phone
/// leaves some out) and why it's a start.
struct LandingStartPicks: View {
    let picks: [Landing.StartPick]
    let source: String

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?

    var body: some View {
        let wide = pose == .wide
        // Read once here, not per card (`PosterRow`).
        let watched = model?.homeViewer.watchedIds ?? []
        VStack(spacing: wide ? Spacing.s24 : Spacing.s12) {
            ForEach(picks) { pick in
                StartCard(pick: pick, source: source, wide: wide, watched: watched.contains(pick.show.id))
            }
        }
    }
}

private struct StartCard: View {
    let pick: Landing.StartPick
    let source: String
    let wide: Bool
    let watched: Bool

    var body: some View {
        let route = SeriesRoute(id: pick.show.id, source: source)
        let meta = pick.meta.filter { !$0.text.text(wide: wide).isEmpty }
        NavigationLink(value: route) {
            HStack(alignment: .top, spacing: wide ? Spacing.s24 : Spacing.s16) {
                Picture(pick.show.poster, .poster, radius: 8, title: pick.show.title)
                    .frame(width: wide ? 96 : 72)
                    .overlay(alignment: .topLeading) {
                        if watched {
                            WatchedBadge(compact: true).padding(Spacing.s4)
                        }
                    }
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: pick.kicker.uppercased())
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))
                    Text(verbatim: pick.show.title)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .padding(.top, Spacing.s8)
                    if !meta.isEmpty {
                        MetaRow(items: meta.map { MetaItem(text: $0.text.text(wide: wide), glyph: $0.icon.glyph) })
                            .padding(.top, Spacing.s8)
                    }
                    if !pick.why.isEmpty {
                        Text(verbatim: pick.why)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.8))
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.top, Spacing.s12)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(wide ? Spacing.s24 : Spacing.s20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .cardSurface()
            .contentShape(.rect(cornerRadius: 16))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(Text(verbatim: "\(pick.kicker): \(pick.show.title)"))
        .accessibilityValue(Text(verbatim: pick.why))
    }
}
