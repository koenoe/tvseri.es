import Core
import SwiftUI

/// Web `CatchingUp` (`catching-up/CatchingUpLane.tsx` + `CatchUpRun.tsx`):
/// borderless `72 × 108` poster rows capped at 1 with an interactive chip
/// strip (tapping `k` marks `0...k` watched with Undo), next-up subtitle, and
/// season runway metadata.
struct ProfileCatchingUpLane: View {
    @Bindable var session: ProfileSession
    let catchingUp: ProfileOverview.CatchingUp
    let isDayZero: Bool
    let toast: ToastCenter
    var onOpenRemote: (Int, String, String, String, String, CGRect) -> Void = { _, _, _, _, _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose

    @State private var expanded = false
    /// The episode each series was marked through here, not a chip index:
    /// the reloaded lane's chips start after it, so none of them is lit.
    @State private var marks = LaneMarks()
    @State private var busyIDs: Set<Int> = []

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
                            DashedFoldPill(totalCount: items.count, expanded: $expanded)
                        }
                    }
                }
            }
        )
        // A fresh answer is the truth: what this lane's presses kept since
        // the last one would otherwise overrule it.
        .onChange(of: catchingUp) { _, _ in
            marks = LaneMarks()
        }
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

                    MoreCircleButton(diameter: 32, accessibilityLabel: "More actions for \(item.title)") { frame in
                        onOpenRemote(item.seriesId, item.title, item.poster, "", item.backdropColor, frame)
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

    private func chipStrip(_ item: ProfileOverview.CatchingUpItem, route: SeriesRoute) -> some View {
        let visibleCap = pose == .tall ? 4 : 3
        let chips = Array(item.chips.prefix(visibleCap))
        let hiddenOverflow = max(item.overflowCount, item.chips.count - chips.count)
        let refs = chips.map { item.ref(of: $0) }
        let anyMarked = refs.contains { marks.covers(item.seriesId, $0) }
        let isOut = item.runway?.kind == .outNow

        return HStack(spacing: Spacing.s8) {
            HStack(spacing: Spacing.s6) {
                ForEach(Array(chips.enumerated()), id: \.element.id) { index, chip in
                    let active = marks.covers(item.seriesId, refs[index]) || (!anyMarked && index == 0)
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
                    .disabled(busyIDs.contains(item.seriesId))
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
        let nextChip = marks.marked(item.seriesId).flatMap { last in
            item.chips.first { item.ref(of: $0) > last }
        }
        let nextText: String = if let nextChip, item.chips.contains(where: { marks.covers(item.seriesId, item.ref(of: $0)) }) {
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
                    Text(runway.label)
                        .kitFont(.caption, weight: .medium)
                        .foregroundStyle(Color.cyan)
                    if !runway.date.isEmpty {
                        MetaItem(text: "Premiered \(runway.date)", glyph: .calendar13)
                    }
                }
            } else {
                let isUrgent = (runway.daysToGo ?? 99) <= 1
                let dateColor: Color = isUrgent ? .pinkLight : .white.opacity(0.6)
                HStack(spacing: 10) {
                    if !runway.date.isEmpty {
                        MetaItem(text: runway.date, glyph: .calendar13, color: dateColor)
                    }
                    MetaItem(text: runway.label, glyph: .variantHourglass14)
                }
            }
        }
    }

    private func markThroughChip(_ item: ProfileOverview.CatchingUpItem, throughIndex: Int) {
        guard !busyIDs.contains(item.seriesId), throughIndex < item.chips.count else { return }
        let prior = marks.marked(item.seriesId)
        let slice = Array(item.chips.prefix(throughIndex + 1))
        let refs = slice.map { item.ref(of: $0) }
        let episodeMarks = refs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: .now) }
        busyIDs.insert(item.seriesId)
        marks.set(item.seriesId, through: refs.last)

        let label = slice.last?.code ?? item.nextCode
        Task {
            defer { busyIDs.remove(item.seriesId) }
            do {
                _ = try await model.applyMutation(
                    item.seriesId,
                    region: session.region,
                    command: .markEpisodes(episodeMarks)
                )
                toast.show("Watched \(item.title) up to \(label)", undoLabel: "Undo") {
                    marks.set(item.seriesId, through: prior)
                    _ = try? await model.applyMutation(
                        item.seriesId,
                        region: session.region,
                        command: .unmarkEpisodes(refs)
                    )
                }
            } catch {
                marks.set(item.seriesId, through: prior)
                toast.show("Couldn’t mark \(item.title) watched.", isError: true)
            }
        }
    }
}

private extension ProfileOverview.CatchingUpItem {
    func ref(of chip: ProfileOverview.CatchingUpChip) -> Episode.Ref {
        Episode.Ref(seasonNumber: season, episodeNumber: chip.episode)
    }
}
