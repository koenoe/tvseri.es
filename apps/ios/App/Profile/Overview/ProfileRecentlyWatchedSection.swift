import Core
import SwiftUI

/// Web `RecentlyWatched` (`recently-watched/{SingleTile,StackTile,Slot}.tsx` +
/// `Pile.tsx`): horizontal rail of up to 5 recent poster tiles (`42%` width
/// `< 768`, 5 equal columns `>= 768`), upward-peeking multi-episode `Pile`
/// stacks that expand inline, and a 5-slot dashed empty state.
struct ProfileRecentlyWatchedSection: View {
    let stacks: [ProfileOverview.RecentStack]
    let isOwner: Bool
    let username: String
    var onOpenHistory: () -> Void = {}

    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.kitWide) private var kitWide
    @Environment(\.windowSize) private var windowSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var expandedStackIDs: Set<String> = []

    var body: some View {
        let shownStacks = Array(stacks.prefix(5))
        let baseSlotWidth = resolvedSlotWidth
        let tileRadius: CGFloat = kitWide ? 12 : 10

        VStack(alignment: .leading, spacing: Spacing.s24) {
            ProfileSectionHead(
                title: "Recently watched",
                trailing: {
                    if !shownStacks.isEmpty {
                        HeadLink(title: "History", action: onOpenHistory)
                    }
                }
            )

            if shownStacks.isEmpty {
                emptyRail(slotWidth: baseSlotWidth)
            } else {
                ScrollView(.horizontal) {
                    LazyHStack(alignment: .top, spacing: Spacing.s16) {
                        ForEach(shownStacks) { stack in
                            stackSlot(stack, slotWidth: baseSlotWidth, radius: tileRadius)
                        }
                    }
                    .padding(.top, Spacing.s24)
                    .padding(.horizontal, Spacing.page)
                }
                .scrollIndicators(.hidden)
                .scrollClipDisabled()
                .padding(.horizontal, -Spacing.page)
            }
        }
    }

    private var resolvedSlotWidth: CGFloat {
        // The Duo's vertical bar, closed and open wide.
        let barInset: CGFloat = pose.tabBarAtFoot(windowSafeTop: windowSafeTop) ? 0 : 66
        let contentWidth = max(280, windowSize.width - barInset - Spacing.page * 2)
        if kitWide {
            return max(120, (contentWidth - Spacing.s64) / 5)
        }
        return max(118, contentWidth * 0.42)
    }

    @ViewBuilder
    private func stackSlot(
        _ stack: ProfileOverview.RecentStack,
        slotWidth: CGFloat,
        radius: CGFloat
    ) -> some View {
        if stack.episodes.count > 1 {
            let isExpanded = expandedStackIDs.contains(stack.id)
            if isExpanded {
                HStack(alignment: .top, spacing: Spacing.s16) {
                    ForEach(Array(stack.episodes.enumerated()), id: \.element.id) { index, episode in
                        episodeTile(
                            stack: stack,
                            episode: episode,
                            showCollapseChip: index == 0,
                            slotWidth: slotWidth,
                            radius: radius
                        )
                    }
                }
            } else {
                collapsedPile(stack, slotWidth: slotWidth, radius: radius)
            }
        } else {
            singleTile(stack, slotWidth: slotWidth, radius: radius)
        }
    }

    private func singleTile(
        _ stack: ProfileOverview.RecentStack,
        slotWidth: CGFloat,
        radius: CGFloat
    ) -> some View {
        let ep = stack.episodes.first
        let route = SeriesRoute(
            id: stack.seriesId,
            source: "profile-recent",
            color: stack.backdropColor,
            season: ep?.season,
            episode: ep?.episode
        )
        let whenText = RelativeDate.when(epochMs: stack.latestWatchedAt)

        return NavigationLink(value: route) {
            VStack(alignment: .leading, spacing: 10) {
                posterCard(
                    url: stack.poster,
                    title: stack.title,
                    radius: radius,
                    showNewBadge: !isOwner && stack.isNewToYou,
                    slotWidth: slotWidth
                )

                HStack(spacing: Spacing.s6) {
                    BadgePill(text: stack.codeRange, variant: .code())
                    Text(whenText)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
                .frame(width: slotWidth, alignment: .leading)
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }

    private func collapsedPile(
        _ stack: ProfileOverview.RecentStack,
        slotWidth: CGFloat,
        radius: CGFloat
    ) -> some View {
        let visibleLayers = Array(stack.episodes.prefix(3))
        let whenText = RelativeDate.when(epochMs: stack.latestWatchedAt)

        return Button {
            withAnimation(reduceMotion ? nil : .snappy(duration: 0.28)) {
                _ = expandedStackIDs.insert(stack.id)
            }
        } label: {
            VStack(alignment: .leading, spacing: 10) {
                ZStack(alignment: .topLeading) {
                    ForEach(Array(visibleLayers.enumerated()).reversed(), id: \.element.id) { depth, _ in
                        Picture(stack.poster, .poster, radius: radius, title: stack.title)
                            .frame(width: slotWidth)
                            .scaleEffect(1 - CGFloat(depth) * 0.08, anchor: .top)
                            .opacity(1 - Double(depth) * 0.3)
                            .offset(y: -CGFloat(depth) * Spacing.s12)
                    }

                    countChip(count: stack.episodes.count)
                        .padding(Spacing.s8)

                    if !isOwner && stack.isNewToYou {
                        NewToYouTag(variant: .art, compact: slotWidth < 112)
                            .frame(maxWidth: .infinity, alignment: .topTrailing)
                            .padding(Spacing.s8)
                    }
                }
                .frame(width: slotWidth)

                HStack(spacing: Spacing.s6) {
                    BadgePill(text: stack.codeRange, variant: .code())
                    Text(whenText)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
                .frame(width: slotWidth, alignment: .leading)
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(stack.title), \(stack.episodes.count) episodes, \(stack.codeRange). Double tap to expand.")
    }

    private func episodeTile(
        stack: ProfileOverview.RecentStack,
        episode: ProfileOverview.RecentEpisode,
        showCollapseChip: Bool,
        slotWidth: CGFloat,
        radius: CGFloat
    ) -> some View {
        let route = SeriesRoute(
            id: stack.seriesId,
            source: "profile-recent",
            color: stack.backdropColor,
            season: episode.season,
            episode: episode.episode
        )
        let whenText = RelativeDate.when(epochMs: episode.watchedAt)

        return VStack(alignment: .leading, spacing: 10) {
            ZStack(alignment: .topLeading) {
                NavigationLink(value: route) {
                    posterCard(
                        url: stack.poster,
                        title: stack.title,
                        radius: radius,
                        showNewBadge: false,
                        slotWidth: slotWidth
                    )
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)

                if showCollapseChip {
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.28)) {
                            _ = expandedStackIDs.remove(stack.id)
                        }
                    } label: {
                        countChip(count: stack.episodes.count)
                            .frame(minWidth: 44, minHeight: 44, alignment: .topLeading)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .padding(Spacing.s8)
                    .accessibilityLabel("Collapse \(stack.title) stack")
                }
            }

            HStack(spacing: Spacing.s6) {
                BadgePill(text: episode.code, variant: .code())
                Text(whenText)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            }
            .frame(width: slotWidth, alignment: .leading)
        }
    }

    private func posterCard(
        url: String,
        title: String,
        radius: CGFloat,
        showNewBadge: Bool,
        slotWidth: CGFloat
    ) -> some View {
        Picture(url, .poster, radius: radius, title: title)
            .frame(width: slotWidth)
            .overlay(alignment: .topTrailing) {
                if showNewBadge {
                    NewToYouTag(variant: .art, compact: slotWidth < 112)
                        .padding(Spacing.s8)
                }
            }
            .posterDropShadow(cornerRadius: radius, opacity: 0.22, radius: 12, y: 6)
    }

    private func countChip(count: Int) -> some View {
        HStack(spacing: 5) {
            GlyphIcon(glyph: .season13, size: 13)
            Text("\(count)")
                .kitFont(.caption, weight: .medium)
                .monospacedDigit()
        }
        .foregroundStyle(.white)
        .padding(.horizontal, Spacing.s8)
        .frame(height: 24)
        .background(Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.6), in: .capsule)
    }

    private func emptyRail(slotWidth: CGFloat) -> some View {
        let subtitle = isOwner
            ? "Nothing watched yet. Your latest episodes line up here, newest first."
            : "Nothing watched yet. \(username)’s latest episodes line up here, newest first."

        return VStack(alignment: .leading, spacing: Spacing.s24) {
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: Spacing.s16) {
                    ForEach(0..<5, id: \.self) { _ in
                        VStack(alignment: .leading, spacing: 10) {
                            RoundedRectangle(cornerRadius: 10)
                                .fill(Color(.ground))
                                .aspectRatio(2 / 3, contentMode: .fit)
                                .overlay {
                                    RoundedRectangle(cornerRadius: 10)
                                        .strokeBorder(
                                            .white.opacity(0.12),
                                            style: StrokeStyle(lineWidth: 2, dash: [6, 5])
                                        )
                                }
                            HStack(spacing: Spacing.s6) {
                                RoundedRectangle(cornerRadius: 6)
                                    .fill(.white.opacity(0.07))
                                    .frame(width: 56, height: 24)
                                Spacer(minLength: 0)
                                Capsule()
                                    .fill(.white.opacity(0.07))
                                    .frame(width: 40, height: 8)
                            }
                        }
                        .frame(width: slotWidth)
                    }
                }
                .padding(.top, Spacing.s24)
                .padding(.horizontal, Spacing.page)
            }
            .scrollDisabled(true)
            .scrollIndicators(.hidden)
            .padding(.horizontal, -Spacing.page)

            HStack(alignment: .top, spacing: Spacing.s8) {
                GlyphIcon(glyph: .history13, size: 13)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, Spacing.s4)
                Text(subtitle)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
    }
}
