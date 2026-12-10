import Core
import SwiftUI

/// Where to start (the web's `WhereToStart`): a card a pick, the poster
/// left (72 wide, 96 from held tall), the kicker, the title and its facts
/// right. One column closed and held tall; three across open wide.
struct LandingStartPicks: View {
    let picks: [Landing.StartPick]
    let source: String

    @Environment(\.pose) private var pose

    var body: some View {
        if pose == .wide {
            HStack(alignment: .top, spacing: Spacing.s24) {
                cards
            }
        } else {
            VStack(spacing: Spacing.s12) {
                cards
            }
        }
    }

    private var cards: some View {
        ForEach(picks) { pick in
            StartCard(pick: pick, source: source, posterWidth: pose == .closed ? 72 : 96)
        }
    }
}

private struct StartCard: View {
    let pick: Landing.StartPick
    let source: String
    let posterWidth: CGFloat

    var body: some View {
        let route = SeriesRoute(id: pick.show.id, source: source)
        NavigationLink(value: route) {
            HStack(alignment: .top, spacing: Spacing.s16) {
                Picture(pick.show.poster, .poster, radius: 8, title: pick.show.title)
                    .frame(width: posterWidth)
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text(verbatim: pick.kicker.uppercased())
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))
                    Text(verbatim: pick.show.title)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    if !pick.meta.isEmpty {
                        MetaRow(items: pick.meta.map { MetaItem(text: $0.text, glyph: $0.icon.glyph) })
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(Spacing.s20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .cardSurface()
            .contentShape(.rect(cornerRadius: 16))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(Text(verbatim: "\(pick.kicker): \(pick.show.title)"))
    }
}
