import Core
import SwiftUI

/// The Spotlight: trending series one slide at a time, full-bleed under the
/// side bar, title art bottom-left on every pose, with the native page
/// control. It moves on by itself every 7 s, except with Reduce Motion or
/// VoiceOver; a swipe restarts the wait.
struct SpotlightCarousel: View {
    let items: [Home.Tile]
    @Binding var selection: Int
    let firstScreen: CGFloat

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver

    var body: some View {
        TabView(selection: $selection) {
            ForEach(Array(items.enumerated()), id: \.element.id) { index, tile in
                SpotlightSlide(tile: tile)
                    .tag(index)
            }
        }
        .tabViewStyle(.page(indexDisplayMode: items.count > 1 ? .always : .never))
        .frame(height: height)
        .task(id: selection) {
            guard !reduceMotion, !voiceOver, items.count > 1 else { return }
            try? await Task.sleep(for: .seconds(7))
            guard !Task.isCancelled else { return }
            withAnimation(.easeInOut(duration: 0.5)) {
                selection = (selection + 1) % items.count
            }
        }
    }

    /// Phone proportions closed; open, most of the first screen, so the next
    /// section shows below it.
    private var height: CGFloat {
        switch pose {
        case .closed: 560
        case .tall: 680
        case .wide: max(480, firstScreen - 96)
        }
    }
}

/// One slide: the backdrop, dissolving into the page colour, and its words
/// bottom-left: title art, the rank, the meta line, the hook.
private struct SpotlightSlide: View {
    let tile: Home.Tile

    @Environment(\.pose) private var pose
    @Environment(\.foldX) private var foldX

    var body: some View {
        let route = SeriesRoute(id: tile.id, source: "spotlight")
        let ink = Color(ink: tile.color)
        NavigationLink(value: route) {
            ZStack(alignment: .bottomLeading) {
                Picture(tile.backdrop, .backdrop)
                    .overlay {
                        LinearGradient(stops: [.init(color: ink.opacity(0), location: 0.35), .init(color: ink.opacity(0.75), location: 0.75), .init(color: ink, location: 1)], startPoint: .top, endPoint: .bottom)
                    }
                    .backgroundExtensionEffect()
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    if tile.logo.isEmpty {
                        Text(tile.title)
                            .kitFont(.display)
                            .foregroundStyle(.white)
                            .lineLimit(2)
                    } else {
                        Picture(tile.logo, .logo)
                            .frame(maxWidth: pose == .closed ? 240 : 300, alignment: .leading)
                            .frame(height: pose == .closed ? 80 : 96)
                    }
                    if !tile.label.isEmpty {
                        MetaItem(text: tile.label, symbol: "chart.line.uptrend.xyaxis", color: .white.opacity(0.8))
                    }
                    FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
                        ForEach(Array(tile.facts.enumerated()), id: \.offset) { _, fact in
                            MetaItem(text: fact, symbol: nil)
                        }
                    }
                    if !tile.line.isEmpty {
                        Text(tile.line)
                            .kitFont(pose == .closed ? .bodySm : .body)
                            .foregroundStyle(.white.opacity(0.8))
                            .lineLimit(1)
                    }
                }
                .frame(maxWidth: blockWidth, alignment: .leading)
                .padding(.horizontal, Spacing.page)
                // Clear of the page control under it.
                .padding(.bottom, Spacing.s48)
            }
        }
        .buttonStyle(.plain)
        .seriesZoomSource(route)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(tile.title)
        .accessibilityHint(tile.line)
    }

    private var blockWidth: CGFloat {
        pose == .wide ? max(0, foldX - Spacing.foldGap / 2 - Spacing.page) : .infinity
    }
}
