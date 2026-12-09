import Core
import SwiftUI

/// Web `AlsoWatching` (`visitor/AlsoWatching.tsx` + `AlsoRow.tsx`): cyan dot,
/// count pill, cap 2 borderless `bg-white/4` rows (`40 × 60` poster, code pill,
/// relative date, `NewToYouTag(.inline)`, and `32 × 32` `WatchlistAdd` circle).
struct ProfileAlsoWatchingLane: View {
    @Bindable var session: ProfileSession
    let alsoWatching: ProfileOverview.AlsoWatching
    let username: String
    let hasWatchingNow: Bool
    let toast: ToastCenter
    var onAllInProgress: () -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose

    @State private var expanded = false
    @State private var watchlistOverrides: [Int: Bool] = [:]
    @State private var busyIDs: Set<Int> = []

    var body: some View {
        let items = alsoWatching.items
        let limit = expanded ? items.count : 2
        let shown = Array(items.prefix(limit))

        ProfileLaneCard(
            title: "Also watching",
            dotColor: .cyan,
            hollow: items.isEmpty,
            count: items.count,
            headerTrailing: {
                if hasWatchingNow {
                    ProfileHeadLink(title: "All in progress", action: onAllInProgress)
                }
            },
            content: {
                if items.isEmpty {
                    ProfileEmptyState(
                        glyph: .pauseCircle16,
                        title: "Nothing else in progress",
                        subtitle: "Nothing else \(username) has going."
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
    }

    private func rowView(_ item: ProfileOverview.AlsoWatchingItem) -> some View {
        let onWatchlist = watchlistOverrides[item.seriesId] ?? item.onWatchlist
        let route = SeriesRoute(id: item.seriesId, source: "profile-also-watching", color: item.backdropColor)
        let whenText = RelativeDate.when(epochMs: item.lastWatchedAt)
        let compactNewTag = pose == .closed

        return ProfileLaneRow {
            HStack(alignment: .center, spacing: Spacing.s16) {
                NavigationLink(value: route) {
                    HStack(alignment: .center, spacing: Spacing.s16) {
                        Picture(item.poster, .poster, radius: 5, title: item.title)
                            .frame(width: 40, height: 60)

                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            Text(item.title)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)

                            ViewThatFits(in: .horizontal) {
                                HStack(spacing: Spacing.s8) {
                                    HStack(spacing: 10) {
                                        if let code = item.lastWatchedCode, !code.isEmpty {
                                            BadgePill(text: code, variant: .code(minWidth: 54, height: 22))
                                        }
                                        if !whenText.isEmpty, item.lastWatchedAt != nil {
                                            MetaItem(text: whenText, glyph: .calendar13)
                                                .fixedSize(horizontal: true, vertical: false)
                                        }
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)

                                    if item.isNewToYou {
                                        NewToYouTag(variant: .inline, compact: compactNewTag)
                                    }
                                }

                                HStack(spacing: Spacing.s8) {
                                    HStack(spacing: 10) {
                                        if let code = item.lastWatchedCode, !code.isEmpty {
                                            BadgePill(text: code, variant: .code(minWidth: 54, height: 22))
                                        }
                                        if !whenText.isEmpty, item.lastWatchedAt != nil {
                                            MetaItem(text: whenText, glyph: .calendar13)
                                                .fixedSize(horizontal: true, vertical: false)
                                        }
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)

                                    if item.isNewToYou {
                                        NewToYouTag(variant: .inline, compact: true)
                                    }
                                }

                                HStack(spacing: Spacing.s8) {
                                    if let code = item.lastWatchedCode, !code.isEmpty {
                                        BadgePill(text: code, variant: .code(minWidth: 54, height: 22))
                                    }
                                    Spacer(minLength: 0)
                                    if item.isNewToYou {
                                        NewToYouTag(variant: .inline, compact: true)
                                    }
                                }
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)

                if item.canAddWatchlist {
                    CircleActionButton(
                        glyph: .plus16,
                        activeGlyph: .check16,
                        isActive: onWatchlist,
                        size: 32,
                        isDisabled: busyIDs.contains(item.seriesId),
                        accessibilityLabel: onWatchlist
                            ? "Remove \(item.title) from watchlist"
                            : "Add \(item.title) to watchlist"
                    ) {
                        toggleWatchlist(item, currentlyOn: onWatchlist)
                    }
                }
            }
        }
    }

    private func toggleWatchlist(_ item: ProfileOverview.AlsoWatchingItem, currentlyOn: Bool) {
        guard !busyIDs.contains(item.seriesId) else { return }
        busyIDs.insert(item.seriesId)
        watchlistOverrides[item.seriesId] = !currentlyOn
        Task {
            defer { busyIDs.remove(item.seriesId) }
            do {
                _ = try await model.applyMutation(
                    item.seriesId,
                    region: session.region,
                    command: .setInList(list: .watchlist, value: !currentlyOn)
                )
            } catch {
                watchlistOverrides[item.seriesId] = currentlyOn
                toast.show("Couldn’t update watchlist.", isError: true)
            }
        }
    }
}
