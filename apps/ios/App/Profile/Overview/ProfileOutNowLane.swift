import Core
import SwiftUI

/// Web `OutNow` (`out-now/OutNowLane.tsx` + `OutNowRow.tsx`): cyan-tinted
/// translucent panel with glowing cyan dot and borderless `34 × 51` rows
/// (single episode vs full-season binge block) plus `ToggleEye` and Remote.
struct ProfileOutNowLane: View {
    @Bindable var session: ProfileSession
    let outNow: ProfileOverview.OutNow
    let toast: ToastCenter
    var onOpenRemote: (Int, String, String, String, String, CGRect) -> Void = { _, _, _, _, _, _ in }

    @Environment(AppModel.self) private var model
    @State private var expanded = false
    @State private var watchedKeys: Set<String> = []
    @State private var busyKeys: Set<String> = []

    var body: some View {
        let items = outNow.items
        let remaining = items.filter { !watchedKeys.contains($0.id) }
        let limit = expanded ? items.count : 2
        let shown = Array(items.prefix(limit))

        ProfileLaneCard(
            title: "Out now",
            dotColor: .cyan,
            hollow: remaining.isEmpty,
            glow: !remaining.isEmpty,
            count: remaining.count,
            style: .outNow(empty: remaining.isEmpty),
            content: {
                if items.isEmpty {
                    ProfileEmptyState(
                        glyph: .inbox16,
                        title: "Nothing new out",
                        subtitle: outNow.nextComingUpText ?? "New episodes of your series, the day they land."
                    )
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s20) {
                        ForEach(shown) { item in
                            rowView(item)
                        }
                        if items.count > 2 {
                            DashedFoldPill(totalCount: items.count, expanded: $expanded)
                        }
                    }
                    .padding(.horizontal, Spacing.s4)
                    .padding(.top, Spacing.s2)
                    .padding(.bottom, Spacing.s4)
                }
            }
        )
    }

    private func rowView(_ item: ProfileOverview.OutNowItem) -> some View {
        let route = SeriesRoute(
            id: item.seriesId,
            source: "profile-out-now",
            color: item.backdropColor,
            season: item.season,
            episode: item.kind == .episode ? item.episode : nil
        )
        let isWatched = watchedKeys.contains(item.id)
        let whenText = WatchDateCalendar.formatAirWeekdayDate(item.airDate) ?? item.subtitle

        return HStack(alignment: .center, spacing: Spacing.s12) {
            NavigationLink(value: route) {
                HStack(alignment: .center, spacing: Spacing.s12) {
                    Picture(item.poster, .poster, radius: 5, title: item.title)
                        .frame(width: 34, height: 51)
                        .overlay {
                            RoundedRectangle(cornerRadius: 5)
                                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                        }

                    VStack(alignment: .leading, spacing: 7) {
                        Text(item.title)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)

                        if item.kind == .seasonComplete {
                            HStack(spacing: Spacing.s8) {
                                BadgePill(text: item.code, variant: .code(minWidth: 54, height: 22))
                                Text(item.cancelled ? "\(item.subtitle) · cancelled" : item.subtitle)
                                    .kitFont(.caption, weight: .medium)
                                    .foregroundStyle(Color.cyan)
                                    .lineLimit(1)
                            }

                            HStack(spacing: Spacing.s16) {
                                Capsule()
                                    .fill(.white.opacity(0.3))
                                    .frame(minWidth: 40, maxWidth: .infinity)
                                    .frame(height: 4)

                                if let footnote = item.footnote, !footnote.isEmpty {
                                    Text(footnote)
                                        .kitFont(.caption)
                                        .monospacedDigit()
                                        .foregroundStyle(.white.opacity(0.8))
                                        .lineLimit(1)
                                }
                            }
                        } else {
                            ViewThatFits(in: .horizontal) {
                                HStack(spacing: Spacing.s8) {
                                    BadgePill(text: item.code, variant: .code(minWidth: 54, height: 22))
                                    MetaItem(text: whenText, glyph: .calendar13)
                                        .fixedSize(horizontal: true, vertical: false)
                                    if let runtime = item.runtimeText, !runtime.isEmpty {
                                        MetaItem(text: runtime, glyph: .clock13)
                                            .fixedSize(horizontal: true, vertical: false)
                                    }
                                }
                                HStack(spacing: Spacing.s8) {
                                    BadgePill(text: item.code, variant: .code(minWidth: 54, height: 22))
                                    MetaItem(text: whenText, glyph: .calendar13)
                                        .fixedSize(horizontal: true, vertical: false)
                                }
                                BadgePill(text: item.code, variant: .code(minWidth: 54, height: 22))
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)

            HStack(spacing: Spacing.s6) {
                CircleActionButton(
                    glyph: .eye16,
                    activeGlyph: .eyeFilled16,
                    isActive: isWatched,
                    isDisabled: busyKeys.contains(item.id),
                    accessibilityLabel: isWatched ? "Undo mark \(item.code) watched" : "Mark \(item.code) watched"
                ) {
                    toggleOutNowWatched(item, currentlyWatched: isWatched)
                }

                MoreCircleButton(diameter: 32, accessibilityLabel: "More actions for \(item.title)") { frame in
                    onOpenRemote(item.seriesId, item.title, item.poster, "", item.backdropColor, frame)
                }
            }
        }
    }

    private func toggleOutNowWatched(_ item: ProfileOverview.OutNowItem, currentlyWatched: Bool) {
        guard !busyKeys.contains(item.id) else { return }
        busyKeys.insert(item.id)
        if currentlyWatched {
            watchedKeys.remove(item.id)
        } else {
            watchedKeys.insert(item.id)
        }

        let command: SeriesMarkCommand
        let undoCommand: SeriesMarkCommand
        if item.kind == .seasonComplete {
            command = currentlyWatched ? .unmarkScope(seasonNumber: item.season) : .markScope(seasonNumber: item.season, when: .now)
            undoCommand = currentlyWatched ? .markScope(seasonNumber: item.season, when: .now) : .unmarkScope(seasonNumber: item.season)
        } else {
            let ref = Episode.Ref(seasonNumber: item.season, episodeNumber: item.episode)
            command = currentlyWatched ? .unmarkEpisodes([ref]) : .markEpisodes([.init(ref: ref, when: .now)])
            undoCommand = currentlyWatched ? .markEpisodes([.init(ref: ref, when: .now)]) : .unmarkEpisodes([ref])
        }

        Task {
            defer { busyKeys.remove(item.id) }
            do {
                _ = try await model.applyMutation(item.seriesId, region: session.region, command: command)
                if !currentlyWatched {
                    toast.show("Marked \(item.code) watched", undoLabel: "Undo") {
                        watchedKeys.remove(item.id)
                        _ = try? await model.applyMutation(item.seriesId, region: session.region, command: undoCommand)
                    }
                }
            } catch {
                if currentlyWatched {
                    watchedKeys.insert(item.id)
                } else {
                    watchedKeys.remove(item.id)
                }
                toast.show("Couldn’t update \(item.title).", isError: true)
            }
        }
    }
}
