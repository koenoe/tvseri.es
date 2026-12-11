import Core
import SwiftUI

/// Web `Paused` (`paused/PausedLane.tsx` + `PausedRow.tsx`): borderless
/// `bg-white/4` rows with desaturated `40 × 60` posters, `"Stop all"` sweep
/// with single Undo, and `@544 pt` responsive stacked / 3-column layout.
struct ProfilePausedLane: View {
    @Bindable var session: ProfileSession
    let items: [ProfileOverview.PausedItem]
    let isDayZero: Bool
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.today) private var today

    @State private var expanded = false
    /// A bulk Stop all in flight: its rows leave at once (the store takes
    /// the write once it saved).
    @State private var dismissedIDs: Set<Int> = []
    @State private var busyIDs: Set<Int> = []
    /// Stopping is destructive, so it asks first, as the Remote's Stop
    /// watching does: the row waiting on its answer, or the whole lane.
    @State private var confirmingStopID: Int?
    @State private var confirmingStopAll = false

    var body: some View {
        let visible = items.filter { !dismissedIDs.contains($0.seriesId) && !setAside($0.seriesId) }
        let shownIDs = Self.shownIDs(
            items: items,
            dismissed: dismissedIDs,
            setAside: setAside,
            expanded: expanded
        )

        ProfileLaneCard(
            title: "Paused",
            dotColor: .white,
            hollow: visible.isEmpty,
            count: visible.count,
            headerTrailing: {
                if !visible.isEmpty {
                    let count = stopTargets(visible).count
                    ProfileHeadLink(title: "Stop all") {
                        confirmingStopAll = true
                    }
                    .confirmationDialog(
                        "Stop \(count) series?",
                        isPresented: $confirmingStopAll,
                        titleVisibility: .visible
                    ) {
                        Button("Stop watching", role: .destructive) {
                            stopAll(visible)
                        }
                        Button("Cancel", role: .cancel) {}
                    }
                }
            },
            content: {
                if visible.isEmpty {
                    ProfileEmptyState(
                        glyph: .pauseCircle16,
                        title: "Nothing paused",
                        subtitle: isDayZero
                            ? "Series you haven’t touched in 3 months."
                            : "No series in progress has gone 3 months without a watch."
                    )
                } else {
                    // TWEAKED (technical: rows fold away): each gap rides on
                    // the row below it, the same 10 pt, so a row that's
                    // answered folds out with its gap (`FoldAway`) and the
                    // next one, past the first three, folds in.
                    VStack(alignment: .leading, spacing: 0) {
                        Text("Not watched in over 3 months. Still watching?")
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .padding(.top, -Spacing.s4)
                            .padding(.bottom, Spacing.s4)
                            .padding(.horizontal, Spacing.s2)

                        ForEach(items) { item in
                            FoldAway(shown: shownIDs.contains(item.seriesId)) {
                                pausedRow(item)
                                    .padding(.top, 10)
                            }
                        }

                        if visible.count > 3 {
                            DashedFoldPill(totalCount: visible.count, expanded: $expanded)
                                .padding(.top, 10)
                        }
                    }
                }
            }
        )
        // A fresh answer is the truth: what this lane's presses kept since
        // the last one would otherwise overrule it.
        .onChange(of: items) { _, _ in
            dismissedIDs = []
        }
    }

    /// The rows the lane shows: still paused (not answered here, not stopped
    /// or snoozed in the store), the first three unless it's unfolded.
    static func shownIDs(
        items: [ProfileOverview.PausedItem],
        dismissed: Set<Int>,
        setAside: (Int) -> Bool,
        expanded: Bool
    ) -> Set<Int> {
        let visible = items.filter { !dismissed.contains($0.seriesId) && !setAside($0.seriesId) }
        return Set((expanded ? visible : Array(visible.prefix(3))).map(\.seriesId))
    }

    private func pausedRow(_ item: ProfileOverview.PausedItem) -> some View {
        let route = SeriesRoute(id: item.seriesId, source: "profile-paused", color: item.backdropColor)
        let lastWhen = item.lastWatchedAt.map { ms in
            RelativeDate.when(Date(timeIntervalSince1970: ms / 1000), now: today, capital: false)
        }
        let metaLine = lastWhen.map { "Last watched \($0)" } ?? "Over 3 months ago"
        let wideRow = pose == .tall

        return ProfileLaneRow(padding: EdgeInsets(top: 10, leading: 14, bottom: 10, trailing: 14)) {
            Group {
                if wideRow {
                    HStack(alignment: .center, spacing: Spacing.s16) {
                        rowLink(item: item, metaLine: metaLine, route: route)

                        VStack(alignment: .trailing, spacing: Spacing.s8) {
                            actionButtons(for: item)
                            Text("Back in 3 months")
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                        }
                    }
                } else {
                    HStack(alignment: .top, spacing: Spacing.s16) {
                        NavigationLink(value: route) {
                            Picture(item.poster, .poster, radius: 6, title: item.title)
                                .frame(width: 40, height: 60)
                                .saturation(0.4)
                                .overlay {
                                    RoundedRectangle(cornerRadius: 6)
                                        .fill(.black.opacity(0.08))
                                        .allowsHitTesting(false)
                                }
                                .posterDropShadow(cornerRadius: 6, opacity: 0.6, radius: 8, y: 4)
                        }
                        .buttonStyle(TileButton())
                        .seriesZoomSource(route)

                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            NavigationLink(value: route) {
                                VStack(alignment: .leading, spacing: Spacing.s8) {
                                    Text(item.title)
                                        .kitFont(.bodySm, weight: .semibold)
                                        .foregroundStyle(.white)
                                        .lineLimit(1)

                                    HStack(spacing: 10) {
                                        BadgePill(text: item.code, variant: .code(minWidth: 54, height: 22))
                                        Text(metaLine)
                                            .kitFont(.meta)
                                            .foregroundStyle(.white.opacity(0.6))
                                            .lineLimit(1)
                                    }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .contentShape(.rect)
                            }
                            .buttonStyle(TileButton())

                            actionButtons(for: item)

                            Text("Back in 3 months")
                                .kitFont(.meta)
                                .foregroundStyle(.white.opacity(0.6))
                                .padding(.top, -Spacing.s4)
                        }
                    }
                }
            }
        }
    }

    private func rowLink(item: ProfileOverview.PausedItem, metaLine: String, route: SeriesRoute) -> some View {
        NavigationLink(value: route) {
            HStack(alignment: .center, spacing: Spacing.s16) {
                Picture(item.poster, .poster, radius: 6, title: item.title)
                    .frame(width: 40, height: 60)
                    .saturation(0.4)
                    .overlay {
                        RoundedRectangle(cornerRadius: 6)
                            .fill(.black.opacity(0.08))
                            .allowsHitTesting(false)
                    }
                    .posterDropShadow(cornerRadius: 6, opacity: 0.6, radius: 8, y: 4)

                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text(item.title)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)

                    HStack(spacing: 10) {
                        BadgePill(text: item.code, variant: .code(minWidth: 54, height: 22))
                        Text(metaLine)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }

    private func actionButtons(for item: ProfileOverview.PausedItem) -> some View {
        let disabled = busyIDs.contains(item.seriesId)
        return FlowLayout(spacing: Spacing.s6, lineSpacing: Spacing.s6) {
            Button("Snooze") {
                applyPausedAction(item: item, stop: false)
            }
            .buttonStyle(.borderedCapsule(.xs, leadingIcon: false, active: true, label: .bodySm))
            .disabled(disabled)

            Button("Stop watching", role: .destructive) {
                confirmingStopID = item.seriesId
            }
            .buttonStyle(.borderedCapsule(.xs, leadingIcon: false, label: .bodySm))
            .disabled(disabled)
            .confirmationDialog(
                "Stop watching \(item.title)?",
                isPresented: confirmingStop(item.seriesId),
                titleVisibility: .visible
            ) {
                Button("Stop watching", role: .destructive) {
                    applyPausedAction(item: item, stop: true)
                }
                Button("Cancel", role: .cancel) {}
            }
        }
    }

    private func confirmingStop(_ id: Int) -> Binding<Bool> {
        Binding(
            get: { confirmingStopID == id },
            set: { if !$0, confirmingStopID == id { confirmingStopID = nil } }
        )
    }

    private func applyPausedAction(item: ProfileOverview.PausedItem, stop: Bool) {
        guard !busyIDs.contains(item.seriesId) else { return }
        let plan = MarkPlan(commands: [.prefs(.init(paused: .some(stop ? "stop" : "snooze")))])
        // The row folds out and the next one's buttons slide up under the
        // finger: one press, one answer (the web's `PausedRow`).
        PressGate.shared.press(.paused(series: item.seriesId), TouchSpot.info) {
            busyIDs.insert(item.seriesId)
            return Task {
                defer { busyIDs.remove(item.seriesId) }
                await model.marks(item.seriesId).press(plan, toast: toast)
            }
        }
    }

    /// Stopped or snoozed as the store draws it (a press here or anywhere,
    /// its Undo bringing the row back).
    private func setAside(_ id: Int) -> Bool {
        guard let library = model.seriesStore.entry(id).library else { return false }
        return library.stopped == true || library.snoozed == true
    }

    /// The Library's bulk stop, as the web's Stop all (`usePausedAnswers`
    /// calls the shelves' `bulk`): one write for up to `LibrarySelection.max`
    /// series, its toast in the shared words (`ProfileSession.runBulk`,
    /// `ToastCenter.showBulk`), one Undo (a bulk unstop), and Try again for
    /// the rows a partial write brought back.
    private func stopAll(_ visible: [ProfileOverview.PausedItem]) {
        let targets = stopTargets(visible)
        guard !targets.isEmpty, !session.isApplyingBulk else { return }
        Task { await stop(BulkWrite(action: .stop, seriesIds: targets.map(\.seriesId))) }
    }

    /// The rows one Stop all writes, so its confirm names the same count.
    private func stopTargets(_ visible: [ProfileOverview.PausedItem]) -> [ProfileOverview.PausedItem] {
        Array(visible.filter { !busyIDs.contains($0.seriesId) }.prefix(LibrarySelection.max))
    }

    private func stop(_ write: BulkWrite) async {
        let ids = write.seriesIds
        busyIDs.formUnion(ids)
        dismissedIDs.formUnion(ids)
        defer { busyIDs.subtract(ids) }
        guard let outcome = await session.runBulk(write, model: model) else {
            dismissedIDs.subtract(ids)
            return
        }
        // The rows that failed come back; the reload settles the rest.
        dismissedIDs.subtract(outcome.failed)
        toast.showBulk(outcome, session: session, model: model, onUndo: { dismissedIDs.subtract(ids) }) {
            await stop($0)
        }
    }
}
