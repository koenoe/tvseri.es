import Artwork
import Core
import SwiftUI

/// The watched group under the wall (`FocusWall.tsx` + `WallCompact.tsx`):
/// heading ("6 watched · 1 skipped"), compact rows with their 128 × 72 still,
/// watched day, and live 36 pt eye pill (`EyePill variant="compact"`), and
/// runs of 3+ folded into a `StackRow` with fanned stills and `Show` pill.
struct WatchedGroup: View {
    let watched: Season.Watched
    let episodes: Namespace.ID
    let onEpisode: (Episode.Ref) -> Void
    var onMarkEpisode: ((EpisodeTile) -> Void)? = nil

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
        CompactRow(
            episode: episode,
            episodes: episodes,
            onOpen: { onEpisode(episode.ref) },
            onMark: onMarkEpisode
        )
    }
}

/// Web's `CompactTile` (`WallCompact.tsx`): 128 × 72 still (grayscale + dimmed
/// when skipped), code + title, watched day, and live trailing `EyePill`
/// (36 pt icon-only white circle when watched, "Skipped" pill when skipped).
struct CompactRow: View {
    let episode: EpisodeTile
    let episodes: Namespace.ID
    let onOpen: () -> Void
    var onMark: ((EpisodeTile) -> Void)? = nil

    var body: some View {
        let skipped = episode.mark == .skipped
        HStack(spacing: Spacing.s12 + Spacing.s4) {
            Button(action: onOpen) {
                HStack(spacing: Spacing.s12 + Spacing.s4) {
                    Picture(episode.still, .still, slot: .thumb)
                        .frame(width: 112, height: 63)
                        .saturation(skipped ? 0 : 1)
                        .brightness(skipped ? -0.22 : 0)
                        .clipShape(.rect(cornerRadius: 8))
                    VStack(alignment: .leading, spacing: Spacing.s4) {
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
                .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .matchedTransitionSource(id: SeriesSheet.episode(episode.ref), in: episodes)

            EyePill(variant: .compact, episode: episode, onMark: onMark)
        }
        .padding(Spacing.s12 + Spacing.s2)
        .frame(minHeight: 84)
        .background(.white.opacity(0.05), in: .rect(cornerRadius: 14))
    }
}

/// Web's `StackTile` (`WallCompact.tsx`): three fanned tilted stills (-5°, 0°, +5°),
/// stack title + line, and `Show`/`Hide` capsule (`bg-white/10`).
private struct StackRow<Row: View>: View {
    let stack: Season.Stack
    @ViewBuilder let row: (EpisodeTile) -> Row

    @State private var open = false

    var body: some View {
        let fan = Array(stack.episodes.prefix(3))
        VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: Spacing.s16) {
                ZStack(alignment: .leading) {
                    ForEach(Array(fan.enumerated()), id: \.offset) { index, episode in
                        let angle: Double = index == 0 ? -5 : (index == 2 ? 5 : 0)
                        let offsetX: CGFloat = CGFloat(index) * 8
                        Picture(episode.still, .still, slot: .thumb)
                            .frame(width: 100, height: 56)
                            .background(.white.opacity(0.06))
                            .clipShape(.rect(cornerRadius: 8))
                            .overlay {
                                RoundedRectangle(cornerRadius: 8)
                                    .strokeBorder(.white.opacity(0.1), lineWidth: 0.5)
                            }
                            .shadow(color: .black.opacity(0.5), radius: 8, y: 4)
                            .rotationEffect(.degrees(angle))
                            .offset(x: offsetX)
                    }
                }
                .frame(width: 118, height: 64, alignment: .leading)
                .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: Spacing.s4) {
                    Text(stack.title)
                        .kitFont(.tileTitle)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Text(stack.line)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
                Spacer(minLength: 0)
                Button {
                    withAnimation(.snappy) { open.toggle() }
                } label: {
                    Text(open ? .stackHide : .stackShow)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s16)
                        .frame(height: 34)
                        .background(.white.opacity(0.1), in: .capsule)
                }
                .buttonStyle(.plain)
            }
            .padding(Spacing.s16)
            .background(.white.opacity(0.05), in: .rect(cornerRadius: 14))

            if open {
                ForEach(stack.episodes) { episode in
                    row(episode)
                }
            }
        }
    }
}
