import Core
import SwiftUI

/// Web `OutNow` (`out-now/OutNowLane.tsx` + `OutNowRow.tsx`): cyan-tinted
/// translucent panel with glowing cyan dot and borderless `34 × 51` rows
/// (single episode vs full-season binge block) plus `ToggleEye` and Remote.
struct ProfileOutNowLane: View {
    @Bindable var session: ProfileSession
    let outNow: ProfileOverview.OutNow
    let toast: ToastCenter
    var onOpenRemote: (SeriesMenuTile, CGRect) -> Void = { _, _ in }

    @Environment(AppModel.self) private var model
    @State private var expanded = false
    /// The episode each row's eye marked; whether it is watched is the store's.
    @State private var marks = LaneMarks()
    /// Rows whose eye is finding its episode (a complete season's next).
    @State private var busyKeys: Set<String> = []

    var body: some View {
        let items = outNow.items
        let remaining = items.filter { !isWatched($0) }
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
                            FoldPill(totalCount: items.count, expanded: $expanded)
                        }
                    }
                    .padding(.horizontal, Spacing.s4)
                    .padding(.top, Spacing.s2)
                    .padding(.bottom, Spacing.s4)
                }
            }
        )
        .onChange(of: outNow) { _, _ in
            marks.answerArrived()
        }
    }

    private func rowView(_ item: ProfileOverview.OutNowItem) -> some View {
        let route = SeriesRoute(
            id: item.seriesId,
            source: "profile-out-now",
            color: item.backdropColor,
            season: item.season,
            episode: item.kind == .episode ? item.episode : nil
        )
        let isWatched = isWatched(item)
        let whenText = WatchDateCalendar.formatAirWeekdayDate(item.airDate) ?? item.subtitle

        return HStack(alignment: .center, spacing: Spacing.s12) {
            NavigationLink(value: route) {
                HStack(alignment: .center, spacing: Spacing.s12) {
                    Picture(item.poster, .poster, radius: 5, title: item.title)
                        .frame(width: 34, height: 51)
                        .posterRim(cornerRadius: 5)

                    VStack(alignment: .leading, spacing: 7) {
                        Text(item.title)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)

                        if item.kind == .seasonComplete {
                            // The web's `fit="drop"`: the fact shows whole or not at all.
                            ViewThatFits(in: .horizontal) {
                                HStack(spacing: Spacing.s8) {
                                    BadgePill(text: item.code, variant: .code(minWidth: 54, height: 22))
                                    Text(item.cancelled ? "\(item.subtitle) · cancelled" : item.subtitle)
                                        .kitFont(.caption, weight: .medium)
                                        .foregroundStyle(.ghostless(.cyan))
                                        .fixedSize(horizontal: true, vertical: false)
                                }
                                BadgePill(text: item.code, variant: .code(minWidth: 54, height: 22))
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
                                        // The track gives way, never the count (web `SeasonCompleteLine`).
                                        .fixedSize(horizontal: true, vertical: false)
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

            // Eye and ⋯ one size, as the web's pair; 12 apart so their 44 pt
            // hit areas don't overlap.
            HStack(spacing: Spacing.s12) {
                CircleActionButton(
                    glyph: .eye16,
                    activeGlyph: .eyeFilled16,
                    isActive: isWatched,
                    isDisabled: busyKeys.contains(item.id),
                    accessibilityLabel: isWatched ? "Undo mark \(item.code) watched" : "Mark \(item.code) watched"
                ) {
                    toggleOutNowWatched(item, currentlyWatched: isWatched)
                }

                MoreCircleButton(diameter: MoreCircleButton.compactDiameter, accessibilityLabel: "More actions for \(item.title)") { frame in
                    onOpenRemote(SeriesMenuTile(id: item.seriesId, title: item.title, poster: item.poster, color: item.backdropColor), frame)
                }
            }
        }
    }

    /// The eye marks one episode, as the web's (`OutNowRow`): the new one, or
    /// the season's next to watch for a complete season; never the whole
    /// season, so Undo (and a second press) takes back only that episode and
    /// never deletes or re-dates the rest of the season's history.
    private func toggleOutNowWatched(_ item: ProfileOverview.OutNowItem, currentlyWatched: Bool) {
        guard !busyKeys.contains(item.id) else { return }
        // The row moves on to its next episode in the same spot: one press,
        // one write (the web's `ToggleEye`).
        PressGate.shared.press(.next(series: item.seriesId), TouchSpot.info) {
            busyKeys.insert(item.id)
            return markOutNow(item, currentlyWatched: currentlyWatched)
        }
    }

    /// Finds the row's episode and writes it; the gate holds the eye until
    /// this ends.
    private func markOutNow(_ item: ProfileOverview.OutNowItem, currentlyWatched: Bool) -> Task<Void, Never> {
        let region = session.region
        return Task {
            defer { busyKeys.remove(item.id) }
            let target: EyeTarget = if currentlyWatched {
                marks.takeBack(row: item.id).map(EyeTarget.episode) ?? .unavailable
            } else {
                await episodeToMark(item, region: region)
            }
            if case .seasonWatched = target {
                // Nothing open in the season: it is watched, and nothing is written.
                return
            }
            guard case let .episode(ref) = target else {
                toast.show(MarkingCopy.unavailableMessage, isError: true)
                return
            }
            marks.marked(ref, row: item.id)
            let plan = MarkPlan.toggle(EpisodeState(ref: ref, mark: currentlyWatched ? .watched : .open))
            await model.marks(item.seriesId).press(plan, toast: toast)
        }
    }

    /// The row's episode as the store draws it; a row whose eye is still
    /// finding its episode shows the press at once.
    private func isWatched(_ item: ProfileOverview.OutNowItem) -> Bool {
        marks.isWatched(row: item.id, busy: busyKeys.contains(item.id)) { model.seriesStore.isWatched($0, of: item.seriesId) }
    }

    private enum EyeTarget {
        case episode(Episode.Ref)
        case seasonWatched
        /// The series' state didn't load: refused, as the web's `refuseUnavailable`.
        case unavailable
    }

    /// A new episode is unwatched by being listed. A complete season marks
    /// its next to watch, from the series' own state.
    private func episodeToMark(_ item: ProfileOverview.OutNowItem, region: String) async -> EyeTarget {
        guard item.kind == .seasonComplete else {
            return .episode(Episode.Ref(seasonNumber: item.season, episodeNumber: item.episode))
        }
        guard let me = try? await model.load(.seriesMe(item.seriesId, region: region)) else { return .unavailable }
        guard let next = me.nextUp, next.seasonNumber <= item.season else { return .seasonWatched }
        // Still before this season: it starts at its first episode (the web's E01).
        return .episode(next.seasonNumber == item.season ? next : Episode.Ref(seasonNumber: item.season, episodeNumber: 1))
    }
}
