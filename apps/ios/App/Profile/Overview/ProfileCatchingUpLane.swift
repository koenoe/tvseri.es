import Core
import SwiftUI

/// Web `CatchingUp` (`catching-up/CatchingUpLane.tsx` + `CatchUpRun.tsx`):
/// borderless `72 × 108` poster rows capped at 1 with an interactive chip
/// strip (tapping `k` marks `0...k` watched with Undo), next-up subtitle, and
/// season runway metadata.
struct ProfileCatchingUpLane: View {
    let catchingUp: ProfileOverview.CatchingUp
    let isDayZero: Bool
    let toast: ToastCenter
    var onOpenRemote: (SeriesMenuTile, CGRect) -> Void = { _, _ in }

    @Environment(\.redactionReasons) private var redactionReasons
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.today) private var today

    @State private var expanded = false

    var body: some View {
        let items = catchingUp.items
        let limit = expanded ? items.count : 1
        let shown = Array(items.prefix(limit))

        ProfileLaneCard(
            title: "Catching up",
            dotColor: .cyan,
            hollow: items.isEmpty,
            count: items.count,
            content: {
                if items.isEmpty {
                    ProfileEmptyState(
                        glyph: .complete16,
                        title: isDayZero ? "Nothing piling up" : "All caught up",
                        subtitle: isDayZero
                            ? "Series where a few episodes stacked up."
                            : "No episodes are piling up."
                    )
                } else {
                    VStack(alignment: .leading, spacing: 14) {
                        ForEach(shown) { item in
                            rowView(item)
                        }
                        if items.count > 1 {
                            FoldPill(totalCount: items.count, expanded: $expanded)
                        }
                    }
                }
            }
        )
    }

    private func rowView(_ item: ProfileOverview.CatchingUpItem) -> some View {
        let route = SeriesRoute(id: item.seriesId, source: "profile-catching-up", color: item.backdropColor, season: item.season)
        let waitingWord = item.waitingCount == 1 ? "episode" : "episodes"

        return HStack(alignment: .top, spacing: Spacing.s16) {
            NavigationLink(value: route) {
                Picture(item.poster, .poster, radius: 8, title: item.title)
                    .frame(width: 72, height: 108)
                    .posterDropShadow(cornerRadius: 8, opacity: 0.65, radius: 10, y: 4)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)

            VStack(alignment: .leading, spacing: Spacing.s12) {
                HStack(alignment: .top, spacing: 10) {
                    NavigationLink(value: route) {
                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            Text(item.title)
                                .kitFont(.body, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)

                            FlowLayout(spacing: Spacing.s12, lineSpacing: Spacing.s4) {
                                MetaItem(text: "\(item.waitingCount) \(waitingWord) waiting", glyph: .season13)
                                    .fixedSize(horizontal: true, vertical: false)
                                if let runtime = item.runtimeText, !runtime.isEmpty {
                                    MetaItem(text: runtime, glyph: .clock13)
                                        .fixedSize(horizontal: true, vertical: false)
                                }
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentShape(.rect)
                    }
                    .buttonStyle(TileButton())

                    MoreCircleButton(accessibilityLabel: "More actions for \(item.title)") { frame in
                        onOpenRemote(SeriesMenuTile(id: item.seriesId, title: item.title, poster: item.poster, color: item.backdropColor), frame)
                    }
                }

                chipStrip(item, route: route)

                nextUpLine(item)

                if let runway = item.runway {
                    runwayLine(runway)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, Spacing.s4)
        .padding(.top, Spacing.s4)
        .padding(.bottom, Spacing.s2)
    }

    /// The episode chips, as many as the row holds: in a narrow lane (the
    /// closed display's, 282 pt inside its card) three chips and "+N" ran
    /// 18 pt past the edge, so the last chips go to "+N" first.
    private func chipStrip(_ item: ProfileOverview.CatchingUpItem, route: SeriesRoute) -> some View {
        let visibleCap = pose == .tall ? 4 : 3
        return ViewThatFits(in: .horizontal) {
            chipRow(item, route: route, cap: visibleCap)
            if visibleCap > 3 {
                chipRow(item, route: route, cap: 3)
            }
            chipRow(item, route: route, cap: 2)
            chipRow(item, route: route, cap: 1)
        }
    }

    private func chipRow(_ item: ProfileOverview.CatchingUpItem, route: SeriesRoute, cap visibleCap: Int) -> some View {
        let chips = Array(item.chips.prefix(visibleCap))
        let hiddenOverflow = max(item.overflowCount, item.chips.count - chips.count)
        let refs = chips.map { item.ref(of: $0) }
        let anyMarked = refs.contains { model.seriesStore.isWatched($0, of: item.seriesId) }
        let isOut = item.runway?.kind == .outNow

        return HStack(spacing: Spacing.s8) {
            HStack(spacing: Spacing.s6) {
                ForEach(Array(chips.enumerated()), id: \.element.id) { index, chip in
                    // A ghost's chips are all the ghost tone: the lit chip is a value.
                    let active = !redactionReasons.isGhost
                        && (model.seriesStore.isWatched(refs[index], of: item.seriesId) || (!anyMarked && index == 0))
                    Button {
                        markThroughChip(item, throughIndex: index)
                    } label: {
                        Text(chip.label)
                            .kitFont(.caption, weight: .medium)
                            .monospacedDigit()
                            .foregroundStyle(active ? Color.ink : .white.opacity(0.8))
                            .padding(.horizontal, 10)
                            .frame(minWidth: 46)
                        .frame(height: 30)
                            .background(active ? Color.white : .white.opacity(0.06), in: .rect(cornerRadius: 8))
                            .frame(minHeight: 44)
                            .contentShape(.rect)
                            .padding(.vertical, -7)
                    }
                    .buttonStyle(.plain)
                    .disabled(!model.seriesStore.entry(item.seriesId).savingRefs.isDisjoint(with: refs))
                    .accessibilityLabel("Mark up to \(chip.code) watched")
                }
            }

            if hiddenOverflow > 0 {
                NavigationLink(value: route) {
                    Text("+\(hiddenOverflow)")
                        .kitFont(.caption, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.horizontal, 10)
                        .frame(minWidth: 46)
                        .frame(height: 30)
                        .background(.white.opacity(0.06), in: .rect(cornerRadius: 8))
                }
                .buttonStyle(.plain)
            }

            if let nextChip = item.nextSeasonChip, !nextChip.isEmpty {
                RoundedRectangle(cornerRadius: 1)
                    .fill(.white.opacity(0.7))
                    .frame(width: 2, height: 16)

                NavigationLink(value: route) {
                    Text(nextChip)
                        .kitFont(.caption, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(isOut ? Color.cyan : Color.pinkLight)
                        .padding(.horizontal, 10)
                        .frame(minWidth: 46)
                        .frame(height: 30)
                        .background(
                            (isOut ? Color.cyan : Color.pink).opacity(isOut ? 0.10 : 0.18),
                            in: .rect(cornerRadius: 8)
                        )
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func nextUpLine(_ item: ProfileOverview.CatchingUpItem) -> some View {
        // The first chip after the ones marked here, while this answer still lists them.
        let marked = item.chips.last { model.seriesStore.isWatched(item.ref(of: $0), of: item.seriesId) }
        let nextChip = marked.flatMap { last in
            item.chips.first { item.ref(of: $0) > item.ref(of: last) }
        }
        let nextText: String = if let nextChip {
            "\(nextChip.code) · \(nextChip.label)"
        } else if !item.nextTitle.isEmpty {
            "\(item.nextCode) \(item.nextTitle)"
        } else {
            item.nextCode
        }

        return HStack(spacing: Spacing.s4) {
            Text("Next up:")
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
            Text(nextText)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(1)
        }
    }

    private func runwayLine(_ runway: ProfileOverview.CatchingUpRunway) -> some View {
        Group {
            if runway.kind == .outNow {
                HStack(spacing: 10) {
                    // `font-medium text-cyan` in the row's `MetaRow`: meta.
                    Text(runway.label ?? "")
                        .kitFont(.meta, weight: .medium)
                        .foregroundStyle(.ghostless(.cyan))
                    if !runway.date.isEmpty {
                        MetaItem(text: runway.date, glyph: .calendar13)
                    }
                }
            } else {
                let daysToGo = RelativeDate.daysTo(airDate: runway.airDate, now: today) ?? 0
                let dateColor: Color = daysToGo <= 1 ? .pinkLight : .white.opacity(0.6)
                HStack(spacing: 10) {
                    if !runway.date.isEmpty {
                        MetaItem(text: runway.date, glyph: .calendar13, color: dateColor)
                    }
                    MetaItem(text: RelativeDate.premiereLine(daysToGo: daysToGo), glyph: .variantHourglass14)
                }
            }
        }
    }

    private func markThroughChip(_ item: ProfileOverview.CatchingUpItem, throughIndex: Int) {
        guard throughIndex < item.chips.count else { return }
        // A chip lit since this answer is watched already: marking it again
        // would move it to today.
        let refs = item.chips.prefix(throughIndex + 1)
            .map { item.ref(of: $0) }
            .filter { !model.seriesStore.isWatched($0, of: item.seriesId) }
        guard !refs.isEmpty else { return }
        let marks = model.marks(item.seriesId)
        // The run redraws from the next episode under the finger: one
        // press, one write (the web's `CatchUpRun`).
        PressGate.shared.press(.next(series: item.seriesId), TouchSpot.info) {
            Task { await marks.press(MarkPlan(commands: [.markEpisodes(refs.map { .init(ref: $0, when: .now) })]), toast: toast) }
        }
    }
}

private extension ProfileOverview.CatchingUpItem {
    func ref(of chip: ProfileOverview.CatchingUpChip) -> Episode.Ref {
        Episode.Ref(seasonNumber: season, episodeNumber: chip.episode)
    }
}
