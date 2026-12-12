import Core
import SwiftUI

/// A landing's section, drawn by its kind (the web's `LandingSections`): a
/// row of posters, a switch between sets of them, Where to start's picks, a
/// numbered list, a length's grid, a decade's landscape or a language's
/// title wall. Each under its head, or its ghost under the failed card.
struct LandingSectionView: View {
    let section: Landing.Section
    /// The landing's, for a length's grid to read on.
    let kind: LandingKind
    let slug: String
    /// A switch's pressed tab (its first until one is pressed).
    let pressed: String?
    /// A row's series: planned by the switches above it (never-repeat).
    let rowShows: [Landing.Show]
    /// A language's pressed script.
    let script: Landing.Scripts.Key?
    let retry: () async -> Void
    let select: (String) -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        if section.kind == .row, !section.failed, rowShows.isEmpty {
            // Under three left by the tab pressed above: the row steps aside.
            EmptyView()
        } else {
            VStack(alignment: .leading, spacing: headGap(wide: wide)) {
                if hasHead {
                    LandingRowHead(section: section, shown: shownTab?.key, select: select)
                        .recordsSnapshotFrame("lead-\(section.id)-head")
                        .padding(.horizontal, Spacing.page)
                }
                if section.failed {
                    SectionFailedSlot(title: section.title.text(wide: wide), height: failedHeight, cornerRadius: 14, retry: retry)
                } else {
                    content
                }
            }
        }
    }

    /// A grid's and a landscape's title is a label only (the web draws no
    /// heading); the numbered list draws its own, with its pages.
    private var hasHead: Bool {
        section.kind != .grid && section.kind != .landscape && section.kind != .ranked
    }

    /// Head to content: a row's 24; a phone's switch line brings its own 24
    /// and the row 16 under it; Where to start, the list and the wall 24.
    private func headGap(wide: Bool) -> CGFloat {
        section.kind == .switch && !wide ? Spacing.s16 : Spacing.s24
    }

    private var shownTab: Landing.Tab? { section.tab(chosen: pressed) }

    @ViewBuilder private var content: some View {
        switch section.kind {
        case .row:
            PosterRow(items: items(rowShows), source: source)
        case .switch:
            if let shown = shownTab {
                PosterRow(items: items(shown.shows), source: source)
                    .id(shown.key)
                    .transition(.opacity)
                    .animation(.easeOut(duration: 0.2), value: shown.key)
            }
        case .start:
            LandingStartPicks(picks: section.picks, source: source)
                .recordsSnapshotFrame("lead-\(section.id)-body")
                .padding(.horizontal, Spacing.page)
        case .ranked:
            LandingRankedList(section: section, source: source)
        case .grid:
            LandingShowGrid(section: section, kind: kind, slug: slug, source: source)
                .recordsSnapshotFrame("lead-\(section.id)-body")
                .padding(.horizontal, Spacing.page)
        case .landscape:
            DecadeLandscape(items: section.landscape)
                .recordsSnapshotFrame("lead-\(section.id)-body")
                .padding(.horizontal, Spacing.page)
        case .wall:
            TitleWall(cards: section.cards, script: script, source: source)
                .recordsSnapshotFrame("lead-\(section.id)-body")
                .padding(.horizontal, Spacing.page)
        case .unknown:
            EmptyView()
        }
    }

    private var source: String { "landing-\(section.id)" }

    private var failedHeight: CGFloat {
        switch section.kind {
        case .start: 3 * 156 + 2 * 12
        case .ranked: 5 * 64
        case .landscape: pose == .wide ? 560 : 11 * 58
        case .wall: 2 * 132 + 12
        default: pose.posterWidth * 3 / 2
        }
    }

    private func items(_ shows: [Landing.Show]) -> [PosterRow.Item] {
        shows.map { PosterRow.Item(id: $0.id, poster: $0.poster, title: $0.title) }
    }
}

/// A landing row's head (the web's `RowHeader` on a landing): the name in
/// title2; open wide on its line, 20 apart, the switch (8 more in), then
/// the subtitle in body-sm white/60 after its 14 pt icon. Closed and held
/// tall the switch is a line of its own under the name, 24 down, and the
/// subtitle isn't drawn.
struct LandingRowHead: View {
    let section: Landing.Section
    let shown: String?
    let select: (String) -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let switchView = section.kind == .switch && section.tabs.count > 1 && !section.failed
        let layout = wide
            ? AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s20))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s24))
        layout {
            Text(verbatim: section.title.text(wide: wide))
                .kitFont(.title2)
                .foregroundStyle(.white)
                .lineLimit(1)
                .accessibilityAddTraits(.isHeader)
                .layoutPriority(1)
            if switchView {
                ScrollView(.horizontal) {
                    SegmentedSwitch(
                        items: section.tabs.map { .init(id: $0.key, label: $0.name) },
                        selection: shown ?? section.tabs.first?.key ?? "",
                        label: section.switchLabel,
                        select: select
                    )
                    .padding(.leading, Spacing.s8)
                    .padding(.trailing, wide ? 0 : Spacing.page)
                }
                .scrollIndicators(.hidden)
                .scrollClipDisabled()
                .scrollBounceBehavior(.basedOnSize)
                .fixedSize(horizontal: wide, vertical: true)
                .padding(.trailing, wide ? 0 : -Spacing.page)
            }
            if wide, !section.subtitle.isEmpty {
                HStack(spacing: Spacing.iconGap) {
                    if let glyph = section.icon?.glyph {
                        GlyphIcon(glyph: glyph, size: 14, textStyle: .footnote)
                            .accessibilityHidden(true)
                    }
                    Text(verbatim: section.subtitle)
                        .kitFont(.bodySm)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.6))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
