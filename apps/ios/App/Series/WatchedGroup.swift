import Artwork
import Core
import SwiftUI

/// The watched group under the wall (`FocusWall.tsx` + `WallCompact.tsx`):
/// heading ("6 watched · 1 skipped"), compact rows with their 128 × 72 still,
/// watched day, and live eye pill (`EyePill variant="compact"`), and
/// runs of 3+ folded into a full-width `StackRow` that expands inline in the grid.
struct WatchedGroup: View {
    let watched: Season.Watched
    var standIn: String = ""
    let episodes: Namespace.ID
    var locked: Bool = false
    let onEpisode: (Episode.Ref) -> Void
    var onMarkEpisode: MarkEpisode? = nil

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @State private var expandedStacks: Set<Int> = []

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(watched.heading)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityAddTraits(.isHeader)
            RowGrid(
                columns: pose == .closed ? 1 : 2,
                split: leadingPane,
                columnGap: pose.gutter,
                rowGap: Spacing.s8
            ) {
                ForEach(Array(watched.items.enumerated()), id: \.offset) { index, item in
                    switch item {
                    case let .episode(episode):
                        row(episode)
                    case let .stack(stack):
                        let key = stack.episodes.first?.episodeNumber ?? index
                        if expandedStacks.contains(key) {
                            ForEach(stack.episodes) { episode in
                                row(episode)
                            }
                        } else {
                            StackRow(stack: stack, standIn: standIn) {
                                withAnimation(.snappy) {
                                    _ = expandedStacks.insert(key)
                                }
                            }
                            .frame(maxWidth: pose == .wide ? 620 : .infinity, alignment: .leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .readingRow(stack.episodes.first?.ref ?? Episode.Ref(seasonNumber: -1, episodeNumber: key))
                            .gridSpan(.row)
                        }
                    }
                }
            }
        }
    }

    private func row(_ episode: EpisodeTile) -> some View {
        CompactRow(
            episode: episode,
            standIn: standIn,
            episodes: episodes,
            locked: locked,
            onOpen: { onEpisode(episode.ref) },
            onMark: onMarkEpisode
        )
        .readingRow(episode.ref)
    }
}

/// Web's `CompactTile` (`WallCompact.tsx`): 128 × 72 still with 1 pt `white/10`
/// rim (grayscale + dimmed when skipped), code + title, watched day, and live
/// `EyePill`. Below the web's 768 (`max-md:`) a skipped row's wide `"Skipped"`
/// pill sits under the text beside the still (`ROW_ACTION_UNDER`): closed,
/// held tall and the closed display on its side, whose half-width columns
/// left the title a letter beside the still and the pill ("S", owner,
/// 11 Dec). Open wide a column keeps the title beside them.
struct CompactRow: View {
    let episode: EpisodeTile
    var standIn: String = ""
    let episodes: Namespace.ID
    var locked: Bool = false
    let onOpen: () -> Void
    var onMark: MarkEpisode? = nil

    @Environment(\.kitWide) private var kitWide
    /// The app's day (`DayClock`), so the words move on at UTC midnight.
    @Environment(\.today) private var today

    var body: some View {
        let skipped = episode.mark == .skipped
        let actionUnder = skipped && !kitWide
        let stillURL = episode.still.isEmpty ? standIn : episode.still

        HStack(alignment: actionUnder ? .top : .center, spacing: Spacing.s16) {
            Button(action: onOpen) {
                HStack(alignment: actionUnder ? .top : .center, spacing: Spacing.s16) {
                    Picture(stillURL, .still, slot: .thumb)
                        .frame(width: 128, height: 72)
                        .saturation(skipped ? 0 : 1)
                        .brightness(skipped ? -0.22 : 0)
                        .clipShape(.rect(cornerRadius: 8))
                        .overlay {
                            RoundedRectangle(cornerRadius: 8)
                                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                                .allowsHitTesting(false)
                        }
                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        EpisodeTitle(code: episode.shortCode, title: episode.title)
                            .lineLimit(1)
                        if let record = episode.record {
                            Text(record.text(now: today))
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                        }
                        if actionUnder {
                            EyePill(variant: .compact, episode: episode, locked: locked, onMark: onMark)
                                .padding(.top, Spacing.s4)
                        }
                    }
                    // The width the code and title are given.
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .recordsSnapshotFrame(skipped ? "skipped-row-text" : "")
                }
                .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .matchedTransitionSource(id: episode.ref, in: episodes)
            .episodeContextMenu(episode)

            if !actionUnder {
                EyePill(variant: .compact, episode: episode, locked: locked, onMark: onMark)
            }
        }
        .padding(Spacing.s16)
        .frame(minHeight: 104)
        .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
    }
}

/// Web's `StackTile` (`WallCompact.tsx`): three fanned tilted stills (-5°, 0°, +5°),
/// stack title + line, and `Show` capsule (`bg-white/10`), spanning the full grid
/// row; on Closed Duo `"Show"` sits under the text beside the fan (`ROW_ACTION_UNDER`).
private struct StackRow: View {
    let stack: Season.Stack
    let standIn: String
    let onExpand: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let fan = Array(stack.episodes.prefix(3))
        let actionUnder = pose == .closed

        HStack(alignment: actionUnder ? .top : .center, spacing: Spacing.s16) {
            ZStack(alignment: .leading) {
                let thumbW: CGFloat = pose == .closed ? 100 : 116
                let thumbH: CGFloat = pose == .closed ? 56 : 65
                let stepX: CGFloat = pose == .closed ? 8 : 12
                ForEach(Array(fan.enumerated()), id: \.offset) { index, episode in
                    let angle: Double = index == 0 ? -5 : (index == 2 ? 5 : 0)
                    let offsetX: CGFloat = CGFloat(index) * stepX
                    let stillURL = episode.still.isEmpty ? standIn : episode.still
                    Picture(stillURL, .still, slot: .thumb)
                        .frame(width: thumbW, height: thumbH)
                        .background(.white.opacity(0.06))
                        .clipShape(.rect(cornerRadius: 8))
                        .overlay {
                            RoundedRectangle(cornerRadius: 8)
                                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                        }
                        .shadow(color: .black.opacity(0.5), radius: 8, y: 4)
                        .rotationEffect(.degrees(angle))
                        .offset(x: offsetX)
                }
            }
            .frame(width: pose == .closed ? 120 : 148, height: pose == .closed ? 64 : 74, alignment: .leading)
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
                if actionUnder {
                    showButton
                        .padding(.top, Spacing.s4)
                }
            }
            Spacer(minLength: 0)
            if !actionUnder {
                showButton
            }
        }
        .padding(Spacing.s16)
        .frame(minHeight: 104)
        .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
    }

    private var showButton: some View {
        Button(action: onExpand) {
            Text(.stackShow)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s16)
                .frame(height: 34)
                .background(.white.opacity(0.1), in: .capsule)
                .padding(.vertical, Spacing.s4 + 1)
                .contentShape(.rect)
                .padding(.vertical, -(Spacing.s4 + 1))
        }
        .buttonStyle(.plain)
        // Several runs may stand folded, each with this one word.
        .accessibilityLabel(Text(verbatim: "\(String(localized: .stackShow)) \(stack.title)"))
    }
}
