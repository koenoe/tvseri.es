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

    @State private var expanded = false
    @State private var dismissedIDs: Set<Int> = []
    @State private var busyIDs: Set<Int> = []

    var body: some View {
        let visible = items.filter { !dismissedIDs.contains($0.seriesId) }
        let limit = expanded ? visible.count : 3
        let shown = Array(visible.prefix(limit))

        ProfileLaneCard(
            title: "Paused",
            dotColor: .white,
            hollow: visible.isEmpty,
            count: visible.count,
            headerTrailing: {
                if !visible.isEmpty {
                    ProfileHeadLink(title: "Stop all") {
                        stopAll(visible)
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
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Not watched in over 3 months. Still watching?")
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .padding(.top, -Spacing.s4)
                            .padding(.bottom, Spacing.s4)
                            .padding(.horizontal, Spacing.s2)

                        ForEach(shown) { item in
                            pausedRow(item)
                        }

                        if visible.count > 3 {
                            DashedFoldPill(totalCount: visible.count, expanded: $expanded)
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

    private func pausedRow(_ item: ProfileOverview.PausedItem) -> some View {
        let route = SeriesRoute(id: item.seriesId, source: "profile-paused", color: item.backdropColor)
        let lastWhen = item.lastWatchedAt.map { ms in
            RelativeDate.when(Date(timeIntervalSince1970: ms / 1000), now: .now, capital: false)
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
            .buttonStyle(.borderedCapsule(.xs, leadingIcon: false, active: true))
            .disabled(disabled)

            Button("Stop watching") {
                applyPausedAction(item: item, stop: true)
            }
            .buttonStyle(.borderedCapsule(.xs, leadingIcon: false))
            .disabled(disabled)
        }
    }

    private func applyPausedAction(item: ProfileOverview.PausedItem, stop: Bool) {
        guard !busyIDs.contains(item.seriesId) else { return }
        busyIDs.insert(item.seriesId)
        dismissedIDs.insert(item.seriesId)
        let plan = MarkPlan(
            commands: [.prefs(.init(paused: .some(stop ? "stop" : "snooze")))],
            undo: [.prefs(.init(paused: .null))],
            message: stop ? "Stopped watching \(item.title)" : "Snoozed \(item.title)"
        )

        Task {
            defer { busyIDs.remove(item.seriesId) }
            let writer = SeriesWriter(model: model, id: item.seriesId, region: session.region)
            let saved = await writer.press(plan, toast: toast, willUndo: {
                dismissedIDs.remove(item.seriesId)
            })
            if !saved { dismissedIDs.remove(item.seriesId) }
        }
    }

    /// The Library's bulk stop, as the web's Stop all (`usePausedAnswers`):
    /// one write for up to `LibrarySelection.max` series, one reload, one Undo. The app's
    /// bulk route has no `unstop`, so Undo clears each stop on its own.
    private func stopAll(_ visible: [ProfileOverview.PausedItem]) {
        let targets = Array(visible.filter { !busyIDs.contains($0.seriesId) }.prefix(LibrarySelection.max))
        guard !targets.isEmpty, !session.isApplyingBulk else { return }
        let ids = targets.map(\.seriesId)
        busyIDs.formUnion(ids)
        dismissedIDs.formUnion(ids)
        Task {
            defer { busyIDs.subtract(ids) }
            guard let result = await session.applyBulk(action: .stop, seriesIds: ids, model: model) else {
                dismissedIDs.subtract(ids)
                toast.show(MarkingCopy.errorMessage, isError: true)
                return
            }
            if result.updatedCount < ids.count {
                // The answer doesn't say which: the reload brings back the ones still paused.
                dismissedIDs.subtract(ids)
                toast.show("\(ids.count - result.updatedCount) couldn’t be stopped", isError: true)
                return
            }
            let region = session.region
            toast.show("Stopped \(ids.count) series", undoLabel: "Undo") {
                dismissedIDs.subtract(ids)
                // Side by side, not one after another; any that fails says so.
                let writes = ids.map { id in
                    Task { @MainActor in
                        let writer = SeriesWriter(model: model, id: id, region: region)
                        return (try? await writer.applyAll([.prefs(.init(paused: .null))])) != nil
                    }
                }
                var failed = false
                for write in writes {
                    if await !write.value { failed = true }
                }
                if failed { toast.show(MarkingCopy.errorMessage, isError: true) }
            }
        }
    }
}
