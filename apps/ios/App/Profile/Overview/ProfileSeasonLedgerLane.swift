import Core
import SwiftUI

/// Web `SeasonLedger` (`season-ledger/LedgerLane.tsx` + `SeasonChart.tsx` +
/// `LedgerRow.tsx`): displays one series at a time with a `"Next: ..."`
/// header switcher, seasonal watched/skipped/gap bars, and max 3 inline
/// `"Watched"` / `"Skipped"` gap rows with per-row Undo.
struct ProfileSeasonLedgerLane: View {
    let session: ProfileSession
    let ledger: ProfileOverview.SeasonLedger
    let isDayZero: Bool

    @Environment(\.toastCenter) private var toast
    @Environment(ProfilePresenter.self) private var presenter: ProfilePresenter?
    @Environment(AppModel.self) private var model
    /// Each row's Undo as its write's answer worded it: it also puts back a
    /// wait or a stop the mark ended. A row marked elsewhere has none.
    @State private var undos: [String: [SeriesMarkCommand]] = [:]

    private enum Decision: Equatable {
        case watched
        case skipped
    }

    var body: some View {
        let active = resolvedActive
        let openCount = openHoleCount(in: active)
        let nextShow = ledger.next(after: active?.seriesId)

        ProfileLaneCard(
            title: "Season ledger",
            dotColor: .white,
            hollow: openCount == 0,
            count: openCount,
            headerTrailing: {
                if let nextShow {
                    let linkTitle = nextShow.title.count > 16 ? "Next series" : "Next: \(nextShow.title)"
                    HeadLink(title: linkTitle) {
                        Task {
                            await session.selectLedger(seriesID: nextShow.seriesId, model: model)
                        }
                    }
                }
            },
            content: {
                if let active {
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        showHeader(active, openCount: openCount)
                        SeasonChartView(seasons: active.seasons)

                        let visibleHoles = Array(active.holes.prefix(3))
                        VStack(spacing: Spacing.s8) {
                            ForEach(visibleHoles) { hole in
                                holeRow(hole, active: active)
                            }
                        }
                    }
                    .opacity(session.loadingLedgerSeriesId != nil ? 0.6 : 1)
                } else {
                    ProfileEmptyState(
                        glyph: .season13,
                        title: "No gaps",
                        subtitle: isDayZero
                            ? "Nothing logged yet, so nothing missing."
                            : "Every episode of what you follow is logged."
                    )
                }
            }
        )
    }

    private var resolvedActive: ProfileLedger? {
        if let active = session.activeLedger {
            return active
        }
        return ledger.active
    }

    private func openHoleCount(in active: ProfileLedger?) -> Int {
        guard let active else { return 0 }
        let settledForSeries = active.holes.prefix(3).count { hole in
            decision(hole, seriesID: active.seriesId) != nil
        }
        return max(0, active.openCount - settledForSeries)
    }

    private func key(seriesID: Int, hole: ProfileLedger.Hole) -> String {
        "\(seriesID)-\(hole.code)"
    }

    private func showHeader(_ active: ProfileLedger, openCount: Int) -> some View {
        let route = SeriesRoute(id: active.seriesId, source: "profile-ledger", season: active.holes.first?.season)
        let tile = SeriesMenuTile(id: active.seriesId, title: active.title, poster: active.poster)
        let extraCount = max(0, active.holes.count - 3)
        let seasonWord = active.seasonCount == 1 ? "season" : "seasons"
        let missingText = openCount == 0
            ? "No gaps left"
            : "\(openCount) \(openCount == 1 ? "episode" : "episodes") missing"

        return HStack(spacing: Spacing.s16) {
            NavigationLink(value: route) {
                HStack(spacing: Spacing.s16) {
                    Picture(active.poster, .poster, radius: 6, title: active.title)
                        .frame(width: 40, height: 60)
                        .posterDropShadow(cornerRadius: 6, opacity: 0.6, radius: 8, y: 4)

                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                            Text(active.title)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)

                            if extraCount > 0 {
                                Button {
                                    presenter?.openHistory(tile, model: model)
                                } label: {
                                    Text("+\(extraCount) more")
                                        .kitFont(.meta)
                                        .foregroundStyle(.white.opacity(0.6))
                                        .frame(minHeight: 44)
                                        .contentShape(.rect)
                                        .padding(.vertical, -12)
                                }
                                .buttonStyle(.plain)
                            }
                        }

                        FlowLayout(spacing: Spacing.s12, lineSpacing: Spacing.s4) {
                            MetaItem(text: "\(active.seasonCount) \(seasonWord)", glyph: .season13)
                                .fixedSize(horizontal: true, vertical: false)
                            MetaItem(text: missingText, glyph: .ring13)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)
            // VoiceOver reads the link as one element, the "+N more" in it.
            .accessibilityActions {
                if extraCount > 0 {
                    Button("Watch history") { presenter?.openHistory(tile, model: model) }
                }
            }
        }
        .padding(.horizontal, Spacing.s4)
        .padding(.top, Spacing.s2)
        .padding(.bottom, Spacing.s4)
    }

    private func holeRow(_ hole: ProfileLedger.Hole, active: ProfileLedger) -> some View {
        let decision = decision(hole, seriesID: active.seriesId)
        let dateText = hole.airDateText.isEmpty ? "Air date unknown" : hole.airDateText

        return HStack(spacing: Spacing.s12) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) {
                    BadgePill(text: hole.code, variant: .code(minWidth: 50, height: 20))
                    MetaItem(text: dateText, glyph: .calendar13)
                        .fixedSize(horizontal: true, vertical: false)
                }
                BadgePill(text: hole.code, variant: .code(minWidth: 50, height: 20))
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if let decision {
                HStack(spacing: Spacing.s12) {
                    IconLine(decision == .watched ? .eye13 : .skipped13, font: .caption, gap: Spacing.s4) {
                        Text(decision == .watched ? "Watched" : "Skipped")
                            .kitFont(.caption)
                    }
                    .foregroundStyle(.white.opacity(0.6))

                    Button {
                        undoHole(hole, seriesID: active.seriesId, decision: decision)
                    } label: {
                        Text("Undo")
                            .kitFont(.caption, weight: .medium)
                            .foregroundStyle(.white.opacity(0.8))
                            .frame(minHeight: 44)
                            .contentShape(.rect)
                            .padding(.vertical, -12)
                    }
                    .buttonStyle(.plain)
                }
            } else {
                HStack(spacing: Spacing.s6) {
                    Button("Watched") {
                        markHoleWatched(hole, seriesID: active.seriesId)
                    }
                    .buttonStyle(.borderedCapsule(.xs, leadingIcon: false, active: true, label: .bodySm))

                    Button("Skipped") {
                        skipHole(hole, seriesID: active.seriesId)
                    }
                    .buttonStyle(.borderedCapsule(.xs, leadingIcon: false, label: .bodySm))
                }
                // The answers keep their words: the code's side gives way
                // (its date drops first), never "W…" / "Sk…" (owner, 11 Dec).
                .fixedSize(horizontal: true, vertical: false)
            }
        }
        .padding(.horizontal, Spacing.s12)
        .padding(.vertical, 10)
        .background(decision == nil ? .white.opacity(0.04) : .clear, in: .rect(cornerRadius: 12))
        .overlay {
            if decision != nil {
                RoundedRectangle(cornerRadius: 12)
                    .strokeBorder(.white.opacity(0.06), lineWidth: 1)
                    .allowsHitTesting(false)
            }
        }
    }

    /// A hole as the store draws it: marked or skipped here or anywhere.
    private func decision(_ hole: ProfileLedger.Hole, seriesID: Int) -> Decision? {
        switch model.seriesStore.entry(seriesID).mark(of: hole.ref) {
        case .watched?, .undated?: .watched
        case .skipped?: .skipped
        default: nil
        }
    }

    private func markHoleWatched(_ hole: ProfileLedger.Hole, seriesID: Int) {
        let when: MarkWhen = hole.airDate.isEmpty ? .now : .localRelease()
        settle(hole, seriesID: seriesID, command: .markEpisodes([.init(ref: hole.ref, when: when)]), failure: "Couldn’t mark \(hole.code) watched.")
    }

    private func skipHole(_ hole: ProfileLedger.Hole, seriesID: Int) {
        settle(hole, seriesID: seriesID, command: .prefs(.init(skip: [hole.code])), failure: "Couldn’t skip \(hole.code).")
    }

    /// The row says what it did itself, so the write is quiet; its Undo is the answer's.
    private func settle(_ hole: ProfileLedger.Hole, seriesID: Int, command: SeriesMarkCommand, failure: String) {
        let rowKey = key(seriesID: seriesID, hole: hole)
        undos[rowKey] = nil
        Task {
            let result = await model.seriesStore.press(seriesID, MarkPlan(commands: [command], quiet: true))
            if result.saved {
                // Undone while the write was out: this Undo is spent.
                if decision(hole, seriesID: seriesID) != nil { undos[rowKey] = result.undo }
            } else if case .failed = result.outcome {
                toast?.show(failure, isError: true)
            }
        }
    }

    /// The answer's own Undo, else (the write still out, or the episode
    /// answered on another page) the decision's opposite: a missing episode
    /// was open before it.
    private func undoHole(_ hole: ProfileLedger.Hole, seriesID: Int, decision: Decision) {
        let rowKey = key(seriesID: seriesID, hole: hole)
        let kept = undos.removeValue(forKey: rowKey) ?? []
        let opposite: SeriesMarkCommand = decision == .watched
            ? .unmarkEpisodes([hole.ref])
            : .prefs(.init(unskip: [hole.code]))
        Task {
            let result = await model.seriesStore.undo(seriesID, kept.isEmpty ? [opposite] : kept)
            if case .failed = result.outcome {
                if !kept.isEmpty { undos[rowKey] = kept }
                toast?.show("Couldn’t undo \(hole.code).", isError: true)
            }
        }
    }
}

private extension ProfileLedger.Hole {
    var ref: Episode.Ref { Episode.Ref(seasonNumber: season, episodeNumber: episode) }
}

private struct SeasonChartView: View {
    let seasons: [ProfileLedger.Season]

    var body: some View {
        let twoCols = seasons.count >= 5
        let half = (seasons.count + 1) / 2

        Group {
            if twoCols {
                HStack(alignment: .top, spacing: Spacing.s24) {
                    seasonColumn(Array(seasons.prefix(half)))
                    seasonColumn(Array(seasons.dropFirst(half)))
                }
            } else {
                seasonColumn(seasons)
            }
        }
        .padding(.horizontal, Spacing.s4)
        .padding(.top, Spacing.s6)
        .padding(.bottom, Spacing.s8)
    }

    private func seasonColumn(_ slice: [ProfileLedger.Season]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(slice) { season in
                let hasGap = season.runs.contains { $0.kind == .gap }
                let unaired = season.runs.allSatisfy { $0.kind == .unaired }

                HStack(spacing: Spacing.s8) {
                    Text("\(season.season)")
                        .kitFont(.caption, weight: hasGap ? .semibold : .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(hasGap ? 1 : 0.6))
                        .frame(width: 16, alignment: .trailing)

                    GeometryReader { proxy in
                        let width = proxy.size.width
                        let total = max(1, season.episodeCount)

                        ZStack(alignment: .leading) {
                            RoundedRectangle(cornerRadius: 2)
                                .fill(.white.opacity(unaired ? 0.12 : 0.06))
                                .frame(height: 4)

                            ForEach(Array(season.runs.enumerated()), id: \.offset) { _, run in
                                if run.kind == .watched || run.kind == .skipped {
                                    let start = CGFloat(max(0, run.from - 1)) / CGFloat(total)
                                    let span = CGFloat(max(0, run.to - run.from + 1)) / CGFloat(total)
                                    let fillOpacity: Double = run.kind == .skipped
                                        ? 0.12
                                        : (hasGap ? 0.90 : 0.38)
                                    RoundedRectangle(cornerRadius: 2)
                                        .fill(.white.opacity(fillOpacity))
                                        .frame(width: max(2, width * span), height: 4)
                                        .offset(x: width * start)
                                }
                            }
                        }
                        .frame(maxHeight: .infinity)
                    }
                    .frame(height: 12)
                }
                .frame(height: 12)
            }
        }
        .frame(maxWidth: .infinity)
    }
}
