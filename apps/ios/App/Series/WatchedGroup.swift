import Artwork
import Core
import SwiftUI

/// The watched group under the wall: its heading ("6 watched · 1 skipped"),
/// compact rows with their watched day, and runs of three or more folded
/// into one row that opens. Read-only until the marking slice: the rows'
/// eye buttons aren't drawn.
struct WatchedGroup: View {
    let watched: Season.Watched
    let episodes: Namespace.ID
    let onEpisode: (Episode.Ref) -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(watched.heading.uppercased())
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityAddTraits(.isHeader)
            LazyVGrid(columns: columns, alignment: .leading, spacing: Spacing.s8) {
                ForEach(Array(watched.items.enumerated()), id: \.offset) { _, item in
                    switch item {
                    case let .episode(episode):
                        row(episode)
                    case let .stack(stack):
                        StackRow(stack: stack) { episode in row(episode) }
                    }
                }
            }
        }
    }

    private var columns: [GridItem] {
        let count = pose == .closed ? 1 : 2
        return Array(repeating: GridItem(.flexible(), spacing: pose == .wide ? Spacing.foldGap : pose.gutter, alignment: .top), count: count)
    }

    private func row(_ episode: EpisodeTile) -> some View {
        Button {
            onEpisode(episode.ref)
        } label: {
            CompactRow(episode: episode)
        }
        .buttonStyle(TileButton())
        .matchedTransitionSource(id: SeriesSheet.episode(episode.ref), in: episodes)
    }
}

/// A watched episode: a small still, the code and title, and when.
struct CompactRow: View {
    let episode: EpisodeTile

    var body: some View {
        HStack(spacing: Spacing.s12) {
            Picture(episode.still, .still, slot: .thumb)
                .frame(width: 72)
                .clipShape(.rect(cornerRadius: 6))
            VStack(alignment: .leading, spacing: Spacing.s2) {
                EpisodeTitle(code: episode.shortCode, title: episode.title)
                    .lineLimit(1)
                if let record = episode.record {
                    Text(record.text(now: .now))
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(Spacing.s8)
        .frame(minHeight: 56)
        .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }
}

/// A folded run of watched episodes ("E01–E09 · watched", "9 episodes · Aug
/// 2025") with Show, which opens it in place.
private struct StackRow<Row: View>: View {
    let stack: Season.Stack
    @ViewBuilder let row: (EpisodeTile) -> Row

    @State private var open = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: Spacing.s12) {
                Picture(stack.episodes.first?.still ?? "", .still, slot: .thumb)
                    .frame(width: 72)
                    .clipShape(.rect(cornerRadius: 6))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: Spacing.s2) {
                    Text(stack.title)
                        .kitFont(.tileTitle)
                        .foregroundStyle(.white)
                    Text(stack.line)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                }
                Spacer(minLength: 0)
                Button {
                    withAnimation(.snappy) { open.toggle() }
                } label: {
                    Text(open ? .stackHide : .stackShow)
                        .kitFont(.caption, weight: .medium)
                }
                .buttonStyle(.bordered)
                .buttonBorderShape(.capsule)
                .tint(.white)
            }
            .padding(Spacing.s8)
            .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
            if open {
                ForEach(stack.episodes) { episode in
                    row(episode)
                }
            }
        }
    }
}
