import Core
import SwiftUI

/// A landing's section, drawn by its kind (the web's `LandingSections`): a
/// row of posters, a switch between sets of them, Where to start's picks,
/// a numbered list, or a grid. Each under its header, or the web's failed
/// line with Try again in its room.
struct LandingSectionView: View {
    let section: Landing.Section
    let retry: () -> Void

    @Environment(\.pose) private var pose
    @State private var tab: String?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.headGap) {
            SectionHeader(verbatim: section.title, subtitle: section.subtitle, subtitleGlyph: section.icon?.glyph, style: .row)
                .padding(.horizontal, Spacing.page)
            if section.failed {
                ZStack {
                    Ghost(shape: RoundedRectangle(cornerRadius: 14), look: .failed)
                    RetryLine(message: .homeSectionUnavailable(section.title), retry: retry)
                        .padding(.horizontal, Spacing.s16)
                }
                .frame(height: pose.posterWidth * 3 / 2)
                .padding(.horizontal, Spacing.page)
            } else {
                content
            }
        }
    }

    @ViewBuilder private var content: some View {
        switch section.kind {
        case .row:
            PosterRow(items: items(section.shows), source: source)
        case .switch:
            if let shown = section.tab(chosen: tab) {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    PillRail(
                        pills: section.tabs.map { .init(id: $0.key, label: $0.name) },
                        selection: shown.key,
                        label: section.switchLabel
                    ) { tab = $0 }
                    .padding(.horizontal, Spacing.page)
                    PosterRow(items: items(shown.shows), source: source)
                        .id(shown.key)
                        .transition(.opacity)
                }
                .animation(.easeOut(duration: 0.2), value: shown.key)
            }
        case .start:
            LandingStartPicks(picks: section.picks, source: source)
                .padding(.horizontal, Spacing.page)
        case .ranked:
            LandingRankedList(items: section.ranked, title: section.title, source: source)
                .padding(.horizontal, Spacing.page)
        case .grid:
            PosterGrid(items: items(section.shows), source: source)
                .padding(.horizontal, Spacing.page)
        case .unknown:
            EmptyView()
        }
    }

    private var source: String { "landing-\(section.id)" }

    private func items(_ shows: [DiscoverShow]) -> [PosterRow.Item] {
        shows.map { PosterRow.Item(id: $0.id, poster: $0.poster, title: $0.title) }
    }
}
