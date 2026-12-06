import Core
import SwiftUI

/// The Focus wall, by the web's rules: Next up first, then the open and
/// upcoming tiles (folded behind "Show all N episodes" past the first few),
/// then the watched group. Closed one tile a row; held tall two; open wide
/// two panes meeting at the fold.
struct EpisodeWall: View {
    let season: Season
    let episodes: Namespace.ID
    let onEpisode: (Episode.Ref) -> Void

    @Environment(\.pose) private var pose
    @State private var unfolded = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s32) {
            VStack(spacing: Spacing.s24) {
                tiles
                if let fold = season.fold, !unfolded, season.visibleOpen(wide: pose == .wide, unfolded: false) < season.open.count {
                    Button {
                        withAnimation(.snappy) { unfolded = true }
                    } label: {
                        Label(fold.label, systemImage: "chevron.down")
                            .labelStyle(TrailingIcon())
                            .kitFont(.bodySm, weight: .medium)
                    }
                    .buttonStyle(.bordered)
                    .buttonBorderShape(.capsule)
                    .controlSize(.large)
                    .tint(.white)
                }
            }
            if let watched = season.watched, !watched.items.isEmpty {
                WatchedGroup(watched: watched, episodes: episodes, onEpisode: onEpisode)
            }
        }
    }

    @ViewBuilder private var tiles: some View {
        let open = Array(season.open.prefix(season.visibleOpen(wide: pose == .wide, unfolded: unfolded)))
        if let focus = season.focus {
            if pose == .wide, !open.isEmpty {
                FoldPanes {
                    focusTile(focus)
                } trailing: {
                    VStack(spacing: pose.gutter) {
                        ForEach(open.prefix(2)) { episode in
                            episodeTile(episode)
                        }
                    }
                }
                grid(Array(open.dropFirst(2)))
            } else {
                focusTile(focus)
                grid(open)
            }
        } else {
            grid(open)
        }
    }

    /// Two to a row held tall and open wide (open wide the two columns are
    /// the fold's panes), one closed.
    @ViewBuilder private func grid(_ episodes: [EpisodeTile]) -> some View {
        if !episodes.isEmpty {
            if pose == .closed {
                VStack(spacing: pose.gutter) {
                    ForEach(episodes) { episode in
                        episodeTile(episode)
                    }
                }
            } else {
                let rows = stride(from: 0, to: episodes.count, by: 2).map { Array(episodes[$0..<min($0 + 2, episodes.count)]) }
                VStack(spacing: pose.gutter) {
                    ForEach(rows, id: \.first?.id) { row in
                        pair(row)
                    }
                }
            }
        }
    }

    @ViewBuilder private func pair(_ row: [EpisodeTile]) -> some View {
        let leading = episodeTile(row[0])
        if pose == .wide {
            FoldPanes {
                leading
            } trailing: {
                if row.count > 1 { episodeTile(row[1]) }
            }
        } else {
            HStack(alignment: .top, spacing: pose.gutter) {
                leading.frame(maxWidth: .infinity)
                Group {
                    if row.count > 1 { episodeTile(row[1]) } else { Color.clear }
                }
                .frame(maxWidth: .infinity)
            }
        }
    }

    private func focusTile(_ focus: Season.Focus) -> some View {
        WallTile(episode: focus.episode, episodes: episodes, onEpisode: onEpisode) {
            FocusTile(focus: focus)
        }
    }

    private func episodeTile(_ episode: EpisodeTile) -> some View {
        WallTile(episode: episode, episodes: episodes, onEpisode: onEpisode) {
            EpisodeTileView(episode: episode)
        }
    }
}

/// A tile that opens its episode sheet, zooming out of it.
private struct WallTile<Content: View>: View {
    let episode: EpisodeTile
    let episodes: Namespace.ID
    let onEpisode: (Episode.Ref) -> Void
    @ViewBuilder let content: Content

    var body: some View {
        Button {
            onEpisode(episode.ref)
        } label: {
            content
        }
        .buttonStyle(TileButton())
        .matchedTransitionSource(id: SeriesSheet.episode(episode.ref), in: episodes)
    }
}

/// A label's icon after its title: "Show all 10 episodes ⌄".
struct TrailingIcon: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: Spacing.s6) {
            configuration.title
            configuration.icon.imageScale(.small)
        }
    }
}

/// A tile's press: the kit's 0.96 scale, no tint.
struct TileButton: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(.rect)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.98 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
