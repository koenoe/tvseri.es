import Core
import SwiftUI

/// Web `AlmostDone` (`almost-done/AlmostDoneLane.tsx` + `AlmostDoneRow.tsx`):
/// borderless `bg-white/4` rows with segmented progress bars, responsive `toGo`
/// placement, and an optimistic eye toggle with Undo toast.
struct ProfileAlmostDoneLane: View {
    @Bindable var session: ProfileSession
    let almostDone: ProfileOverview.AlmostDone
    let hasUpNext: Bool
    let isDayZero: Bool
    let toast: ToastCenter
    var onAllInProgress: () -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    @State private var expanded = false
    /// Keyed by episode: after the reload, the series' next episode isn't watched.
    @State private var marks = LaneMarks()
    @State private var busyIDs: Set<Int> = []

    var body: some View {
        let items = almostDone.items
        let remaining = items.filter { !marks.covers($0.seriesId, $0.ref) }
        let limit = expanded ? items.count : 2
        let shown = Array(items.prefix(limit))

        ProfileLaneCard(
            title: "Almost done",
            dotColor: .cyan,
            hollow: remaining.isEmpty,
            count: remaining.count,
            headerTrailing: {
                if hasUpNext {
                    ProfileHeadLink(title: "All in progress", action: onAllInProgress)
                }
            },
            content: {
                if items.isEmpty {
                    ProfileEmptyState(
                        glyph: .flag16,
                        title: isDayZero ? "No finish line yet" : "No finish line in sight",
                        subtitle: almostDone.closestText ?? "Seasons with an episode or two to go."
                    )
                } else {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(shown) { item in
                            rowView(item)
                        }
                        if items.count > 2 {
                            DashedFoldPill(totalCount: items.count, expanded: $expanded)
                        }
                    }
                }
            }
        )
        // A fresh answer is the truth: what this lane's presses kept since
        // the last one would otherwise overrule it.
        .onChange(of: almostDone) { _, _ in
            marks = LaneMarks()
        }
    }

    private func rowView(_ item: ProfileOverview.AlmostDoneItem) -> some View {
        let route = SeriesRoute(
            id: item.seriesId,
            source: "profile-almost-done",
            color: item.backdropColor,
            season: item.season,
            episode: item.episode
        )
        let isWatched = marks.covers(item.seriesId, item.ref)
        let toGoText = "\(item.toGo) to go"
        let done = item.seasonDone + (isWatched ? 1 : 0)

        return ProfileLaneRow {
            HStack(alignment: .center, spacing: Spacing.s16) {
                NavigationLink(value: route) {
                    HStack(alignment: .center, spacing: Spacing.s16) {
                        Picture(item.poster, .poster, radius: 6, title: item.title)
                            .frame(width: 48, height: 72)
                            .posterDropShadow(cornerRadius: 6, opacity: 0.6, radius: 8, y: 4)

                        VStack(alignment: .leading, spacing: 10) {
                            HStack(alignment: .firstTextBaseline, spacing: 10) {
                                Text(item.title)
                                    .kitFont(.bodySm, weight: .semibold)
                                    .foregroundStyle(.white)
                                    .lineLimit(1)
                                Spacer(minLength: 0)
                                if kitWide {
                                    Text(toGoText)
                                        .kitFont(.caption)
                                        .monospacedDigit()
                                        .foregroundStyle(.white.opacity(0.6))
                                }
                            }

                            SegmentBarView(done: done, total: item.seasonTotal, height: 6)

                            HStack(spacing: 10) {
                                BadgePill(text: item.code, variant: .code(minWidth: 50, height: 20))
                                if !kitWide {
                                    Text(toGoText)
                                        .kitFont(.caption)
                                        .monospacedDigit()
                                        .foregroundStyle(.white.opacity(0.6))
                                        .lineLimit(1)
                                } else if let left = item.timeLeftText, !left.isEmpty {
                                    MetaItem(text: left, glyph: .clock13)
                                }
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)

                CircleActionButton(
                    glyph: .eye16,
                    activeGlyph: .eyeFilled16,
                    isActive: isWatched,
                    isDisabled: busyIDs.contains(item.seriesId),
                    accessibilityLabel: isWatched ? "Undo mark \(item.code) watched" : "Mark \(item.code) watched"
                ) {
                    toggleEpisodeWatched(item, currentlyWatched: isWatched)
                }
            }
        }
    }

    private func toggleEpisodeWatched(_ item: ProfileOverview.AlmostDoneItem, currentlyWatched: Bool) {
        guard !busyIDs.contains(item.seriesId) else { return }
        busyIDs.insert(item.seriesId)
        let ref = item.ref
        let prior = marks.marked(item.seriesId)
        let markCmd: SeriesMarkCommand = .markEpisodes([.init(ref: ref, when: .now)])
        let unmarkCmd: SeriesMarkCommand = .unmarkEpisodes([ref])
        marks.set(item.seriesId, through: currentlyWatched ? nil : ref)

        Task {
            defer { busyIDs.remove(item.seriesId) }
            do {
                _ = try await model.applyMutation(
                    item.seriesId,
                    region: session.region,
                    command: currentlyWatched ? unmarkCmd : markCmd
                )
                if !currentlyWatched {
                    toast.show("Marked \(item.code) watched", undoLabel: "Undo") {
                        marks.set(item.seriesId, through: prior)
                        _ = try? await model.applyMutation(item.seriesId, region: session.region, command: unmarkCmd)
                    }
                }
            } catch {
                marks.set(item.seriesId, through: currentlyWatched ? ref : prior)
                toast.show("Couldn’t update \(item.code).", isError: true)
            }
        }
    }
}

private extension ProfileOverview.AlmostDoneItem {
    var ref: Episode.Ref { Episode.Ref(seasonNumber: season, episodeNumber: episode) }
}
