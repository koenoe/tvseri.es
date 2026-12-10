import Core
import SwiftUI

/// Web `YearInShows` (`shows/`): `ProfileSectionHead("The year in series")` +
/// `SortSwitch` (`"In order watched"` / `"Most hours"`), `< md` top 53-week
/// zoom & drag minimap + quarter switcher + 1272 pt horizontal scroller with
/// pinned row headers & off-screen month pointers, and `>= md` 12-month Gantt.
struct ProfileStatsShowsGanttSection: View {
    nonisolated enum SortMode: String, CaseIterable, Equatable, Sendable {
        case order = "In order watched"
        case hours = "Most hours"
    }

    let shows: ProfileStats.Shows
    let year: Int
    let isCurrentYear: Bool
    var currentWeekIndex: Int? = nil

    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.redactionReasons) private var redaction

    private nonisolated struct ScrollMetrics: Equatable {
        let offsetX: CGFloat
        let contentWidth: CGFloat
    }

    @State private var sortMode = SortMode.order
    @State private var expandedAll = false
    @State private var selectedQuarter = 0
    @State private var viewportWidth: CGFloat = 0
    /// The scroller's offset lives outside this view's state: a scroll frame
    /// redraws the minimap's zoom window, and this body only when `window`
    /// moves (`StatsGanttScroll`).
    @State private var scroll = StatsGanttScroll()
    @State private var scrollPosition = ScrollPosition(edge: .leading)
    @State private var hasInitializedScroll = false
    @State private var scrollContentReady = false
    /// The quarter the scroll position picked: the switch follows the
    /// scroller there, and its `onChange` must not scroll back to that
    /// quarter's start. A flag set around the write can't do it, since
    /// `onChange` runs after the update, when the flag is already down.
    @State private var quarterFromScroll: Int?
    @State private var targetQuarter: Int? = nil
    @State private var prepared: TimelinePreparedData?

    private static let laneEdgeGround = Color(.sRGB, red: 22 / 255, green: 27 / 255, blue: 28 / 255)

    var body: some View {
        let resolved = resolvedPreparedData
        let initialCap = kitWide ? StatsTimelineMath.wideRowLimit : StatsTimelineMath.phoneRowLimit
        let visible = expandedAll
            ? resolved.allSorted
            : (kitWide ? resolved.wideTopRows : resolved.phoneTopRows)
        let shape = RoundedRectangle(cornerRadius: 16)

        VStack(alignment: .leading, spacing: Spacing.s16) {
            ProfileSectionHead(
                title: "The year in series",
                count: shows.totalCount,
                trailing: {
                    if kitWide {
                        sortPicker
                            .frame(width: 248)
                    }
                }
            )

            if !kitWide {
                sortPicker
            }

            VStack(alignment: .leading, spacing: 0) {
                if kitWide {
                    wideHeader(monthTicks: resolved.monthTicks)
                        .padding(.bottom, Spacing.s8)

                    VStack(spacing: 4) {
                        ForEach(visible) { row in
                            wideRow(row, monthTicks: resolved.monthTicks)
                        }
                    }

                    wideLegendRow
                        .padding(.top, Spacing.s12)
                } else {
                    phoneTimelineCardBody(
                        prepared: resolved,
                        visible: visible
                    )
                }
            }
            .padding(.horizontal, kitWide ? 10 : Spacing.s12)
            .padding(.vertical, 14)
            .background(.black.opacity(0.22), in: shape)

            if resolved.allSorted.count > initialCap {
                DashedFoldPill(totalCount: resolved.allSorted.count, expanded: $expandedAll)
            }
        }
        .onAppear {
            syncPreparedIfNeeded()
        }
        .onChange(of: shows) { _, _ in
            syncPreparedIfNeeded()
        }
        .onChange(of: sortMode) { _, _ in
            syncPreparedIfNeeded()
        }
        .onChange(of: year) { _, _ in
            syncPreparedIfNeeded()
            hasInitializedScroll = false
            targetQuarter = nil
            initializePhoneQuarterIfReady()
        }
    }

    private var resolvedPreparedData: TimelinePreparedData {
        if let prepared,
           prepared.shows == shows,
           prepared.year == year,
           prepared.sortMode == sortMode {
            return prepared
        }
        return TimelinePreparedData(shows: shows, year: year, sortMode: sortMode)
    }

    private func syncPreparedIfNeeded() {
        if prepared?.shows != shows || prepared?.year != year || prepared?.sortMode != sortMode {
            prepared = TimelinePreparedData(shows: shows, year: year, sortMode: sortMode)
        }
    }

    private var sortPicker: some View {
        Picker("Sort", selection: $sortMode) {
            ForEach(SortMode.allCases, id: \.self) { mode in
                Text(mode.rawValue).tag(mode)
            }
        }
        .pickerStyle(.segmented)
        // A system control draws its own words through redaction: loading,
        // it's a flat ghost in its own box (the web's switch ghost).
        .ghostFace(Capsule(), active: redaction.drawsStatsGhost)
    }

    // MARK: - Small (`!kitWide`): Minimap Zoom & Drag + Quarter Picker + Horizontal Scroller

    @ViewBuilder
    private func phoneTimelineCardBody(
        prepared: TimelinePreparedData,
        visible: [ProfileStats.ShowRow]
    ) -> some View {
        let trackWidth = CGFloat(StatsTimelineMath.phoneTrackWidth)
        let effectiveViewport = max(1, viewportWidth)
        let maxScroll = max(0, trackWidth - effectiveViewport)
        let overviewRows = prepared.phoneTopRows
        let startsPx = prepared.startsPx
        let rowHeight: CGFloat = typeSize.isAccessibilitySize ? 68 : 56

        ProfileStatsShowsOverviewSlider(
            rows: overviewRows,
            year: year,
            viewportWidth: effectiveViewport,
            scroll: scroll,
            maxScroll: maxScroll,
            onScrub: { targetX in
                targetQuarter = nil
                let clamped = max(0, min(maxScroll, targetX))
                moveScroll(to: clamped)
                scrollPosition.scrollTo(x: clamped)
                syncQuarter(for: Double(clamped), startsPx: startsPx, maxScroll: Double(maxScroll))
            },
            onTapJump: { targetX in
                targetQuarter = nil
                let clamped = max(0, min(maxScroll, targetX))
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.22)) {
                    scrollPosition.scrollTo(x: clamped)
                }
            },
            onScrubEnd: {
                targetQuarter = nil
            },
            onStepQuarter: { delta in
                let next = max(0, min(3, selectedQuarter + delta))
                selectedQuarter = next
            }
        )
        .padding(.bottom, Spacing.s6)

        Picker("Quarter", selection: $selectedQuarter) {
            ForEach(0..<4, id: \.self) { index in
                Text(StatsTimelineMath.quarters[index]).tag(index)
            }
        }
        .pickerStyle(.segmented)
        .ghostFace(Capsule(), active: redaction.drawsStatsGhost)
        .onChange(of: selectedQuarter) { _, next in
            // Cleared on every change: a mark two crossings left behind
            // would swallow a later tap on that quarter.
            let fromScroll = next == quarterFromScroll
            quarterFromScroll = nil
            if fromScroll { return }
            let targetX = CGFloat(min(startsPx[next], Double(maxScroll)))
            targetQuarter = next
            withAnimation(reduceMotion ? nil : .snappy(duration: 0.28)) {
                scrollPosition.scrollTo(x: targetX)
            }
        }
        .padding(.bottom, Spacing.s12)

        ScrollView(.horizontal) {
            PhoneGanttTrackContent(
                visible: visible,
                monthTicks: prepared.monthTicks,
                trackWidth: trackWidth,
                rowHeight: rowHeight,
                ghost: redaction.drawsStatsGhost
            )
            .equatable()
            .recordsSnapshotFrame("chart-gantt-phone")
        }
        .scrollIndicators(.hidden)
        .scrollPosition($scrollPosition)
        // Open wide drops this scroller for the 12-month chart, and the one
        // that comes back opens at the binding's last `scrollTo` (the opening
        // quarter), which a drag doesn't update: hand it where this one was.
        .onDisappear {
            scrollPosition.scrollTo(x: CGFloat(scroll.x))
        }
        .onScrollPhaseChange { _, phase in
            if phase == .interacting {
                targetQuarter = nil
            }
        }
        .onScrollGeometryChange(for: ScrollMetrics.self) { geometry in
            ScrollMetrics(offsetX: geometry.contentOffset.x, contentWidth: geometry.contentSize.width)
        } action: { _, metrics in
            if !scrollContentReady && metrics.contentWidth >= trackWidth - 1 {
                scrollContentReady = true
                initializePhoneQuarterIfReady()
            }
            guard hasInitializedScroll else { return }
            let clamped = max(0, min(maxScroll, metrics.offsetX))
            guard abs(CGFloat(scroll.x) - clamped) > 0.5 else { return }
            moveScroll(to: clamped)
            if let target = targetQuarter {
                let targetX = CGFloat(min(startsPx[target], Double(maxScroll)))
                if abs(clamped - targetX) <= 2 {
                    targetQuarter = nil
                }
            } else {
                syncQuarter(for: Double(clamped), startsPx: startsPx, maxScroll: Double(maxScroll))
            }
        }
        .overlay(alignment: .topLeading) {
            if viewportWidth > 0 {
                phonePinnedOverlay(
                    visible: visible,
                    rowHeight: rowHeight,
                    viewportWidth: viewportWidth
                )
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width in
            guard width > 0 else { return }
            if abs(viewportWidth - width) > 0.5 {
                viewportWidth = width
                moveScroll(to: CGFloat(scroll.x))
            }
            initializePhoneQuarterIfReady()
        }

        phoneLegendRow
            .padding(.top, Spacing.s12)
    }

    /// Pinned header titles, runtimes, edge fades, and off-screen month-span
    /// pointers aligned 1:1 with the scrolling 53-week rows underneath.
    private func phonePinnedOverlay(
        visible: [ProfileStats.ShowRow],
        rowHeight: CGFloat,
        viewportWidth: CGFloat
    ) -> some View {
        let window = scroll.window
        let fadeLeft = window.fadesLeading
        let fadeRight = window.fadesTrailing

        return ZStack(alignment: .topLeading) {
            HStack(spacing: 0) {
                LinearGradient(
                    colors: [Self.laneEdgeGround, .clear],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                .frame(width: 20)
                .opacity(fadeLeft ? 1 : 0)
                .animation(reduceMotion ? nil : .easeOut(duration: 0.15), value: fadeLeft)

                Spacer(minLength: 0)

                LinearGradient(
                    colors: [Self.laneEdgeGround, .clear],
                    startPoint: .trailing,
                    endPoint: .leading
                )
                .frame(width: 20)
                .opacity(fadeRight ? 1 : 0)
                .animation(reduceMotion ? nil : .easeOut(duration: 0.15), value: fadeRight)
            }
            .frame(width: viewportWidth)

            VStack(alignment: .leading, spacing: 0) {
                Spacer().frame(height: 20)

                ForEach(visible) { row in
                    let startWeek = max(0, min(StatsTimelineMath.weeksCount - 1, row.firstWeek))
                    let endWeek = max(startWeek + 1, min(StatsTimelineMath.weeksCount, row.lastWeek))
                    let offLeft = window.hasPassed(week: endWeek)
                    let offRight = window.isBefore(week: startWeek)
                    let spanText = row.months

                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: Spacing.s8) {
                            Text(row.title)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)

                            Spacer(minLength: Spacing.s8)

                            Text(row.runtimeText)
                                .kitFont(.caption)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                        }

                        ZStack {
                            if offLeft {
                                HStack(spacing: Spacing.s4) {
                                    GlyphIcon(systemName: "arrow.left", size: 12)
                                    Text(spanText)
                                        .kitFont(.caption)
                                }
                                .foregroundStyle(.white.opacity(0.6))
                                .frame(maxWidth: .infinity, alignment: .leading)
                            } else if offRight {
                                HStack(spacing: Spacing.s4) {
                                    Text(spanText)
                                        .kitFont(.caption)
                                    GlyphIcon(glyph: .arrowRight16, size: 12)
                                }
                                .foregroundStyle(.white.opacity(0.6))
                                .frame(maxWidth: .infinity, alignment: .trailing)
                            }
                        }
                        .frame(height: 16)
                    }
                    .padding(.vertical, 7)
                    .frame(width: viewportWidth, height: rowHeight, alignment: .topLeading)
                }
            }
        }
        .frame(width: viewportWidth, alignment: .topLeading)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    // MARK: - Wide (`kitWide`): 12-Month Full Timeline

    private func wideHeader(monthTicks: [StatsTimelineMath.MonthTick]) -> some View {
        HStack(spacing: Spacing.s16) {
            Spacer().frame(width: 150)

            GeometryReader { proxy in
                let w = proxy.size.width
                ZStack(alignment: .topLeading) {
                    ForEach(monthTicks, id: \.month) { tick in
                        Text(tick.shortLabel)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                            .padding(.leading, Spacing.s4)
                            .frame(height: 18, alignment: .leading)
                            .overlay(alignment: .leading) {
                                Rectangle().fill(.white.opacity(0.08)).frame(width: 1)
                            }
                            .offset(x: CGFloat(tick.fraction) * w)
                    }
                }
            }
            .frame(height: 18)

            Text("HOURS")
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
                .frame(width: 56, alignment: .trailing)
        }
        .padding(.horizontal, Spacing.s8)
    }

    private func wideRow(
        _ row: ProfileStats.ShowRow,
        monthTicks: [StatsTimelineMath.MonthTick]
    ) -> some View {
        let route = SeriesRoute(id: row.seriesId, source: "profile-stats-shows", color: row.backdropColor)
        return NavigationLink(value: route) {
            HStack(spacing: Spacing.s16) {
                Text(row.title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.9))
                    .lineLimit(1)
                    .frame(width: 150, alignment: .leading)

                GanttTrackCanvas(
                    row: row,
                    monthTicks: monthTicks,
                    gridLineOpacity: 0.04,
                    barHeight: 4,
                    dotSize: 8,
                    tickHeight: 12,
                    insetPerSide: 0.5,
                    ghost: redaction.drawsStatsGhost
                )
                .equatable()
                .frame(maxWidth: .infinity)
                .frame(height: 12)
                .recordsSnapshotFrame("chart-gantt-\(row.id)")

                Text(row.runtimeText)
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(width: 56, alignment: .trailing)
            }
            .padding(.horizontal, Spacing.s8)
            .frame(height: 30)
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }

    // MARK: - Legends & Quarter Sync

    private var phoneLegendRow: some View {
        FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
            HStack(spacing: Spacing.s6) {
                RoundedRectangle(cornerRadius: 1).fill(legendInk(.white.opacity(0.7))).frame(width: 2, height: 12)
                Text("Finished")
            }
            HStack(spacing: Spacing.s6) {
                Circle().fill(legendInk(.cyan)).frame(width: 8, height: 8)
                Text("Still watching")
            }
        }
        .kitFont(.caption)
        .foregroundStyle(.white.opacity(0.6))
        .padding(.top, Spacing.s4)
    }

    private var wideLegendRow: some View {
        FlowLayout(spacing: 20, lineSpacing: Spacing.s4) {
            HStack(spacing: Spacing.s6) {
                RoundedRectangle(cornerRadius: 2).fill(legendInk(.white)).frame(width: 16, height: 4)
                Text("Watched that week")
            }
            HStack(spacing: Spacing.s6) {
                RoundedRectangle(cornerRadius: 2).fill(legendInk(.white.opacity(0.12))).frame(width: 16, height: 4)
                Text("Between first and last")
            }
            HStack(spacing: Spacing.s6) {
                RoundedRectangle(cornerRadius: 1).fill(legendInk(.white.opacity(0.7))).frame(width: 2, height: 12)
                Text("Finished or caught up")
            }
            HStack(spacing: Spacing.s6) {
                Circle().fill(legendInk(.cyan)).frame(width: 8, height: 8)
                Text("Still watching")
            }
        }
        .kitFont(.caption)
        .foregroundStyle(.white.opacity(0.6))
        .padding(.horizontal, Spacing.s8)
        .padding(.top, Spacing.s4)
    }

    /// A legend mark's ink; loading, the ghost fill (no cyan or lit white).
    private func legendInk(_ ink: Color) -> Color {
        redaction.drawsStatsGhost ? StatsGhost.fill : ink
    }

    private func initializePhoneQuarterIfReady() {
        guard !kitWide, !hasInitializedScroll, viewportWidth > 0, scrollContentReady else { return }
        hasInitializedScroll = true
        let resolved = resolvedPreparedData
        let trackWidth = CGFloat(StatsTimelineMath.phoneTrackWidth)
        let maxScroll = max(0, trackWidth - viewportWidth)
        let startsPx = resolved.startsPx
        let opening = StatsTimelineMath.openingQuarter(
            year: year,
            isCurrentYear: isCurrentYear,
            currentWeekIndex: currentWeekIndex
        )
        let startX = CGFloat(min(startsPx[opening], Double(maxScroll)))
        targetQuarter = opening
        // Unmarked: the switch's `onChange` glides the scroller there.
        selectedQuarter = opening
        moveScroll(to: startX)
        scrollPosition.scrollTo(x: startX)
    }

    /// Moves the scroll model to `x` at the viewport measured now.
    private func moveScroll(to x: CGFloat) {
        let viewport = max(1, viewportWidth)
        let maxScroll = max(0, CGFloat(StatsTimelineMath.phoneTrackWidth) - viewport)
        scroll.move(to: Double(x), viewportWidth: Double(viewport), maxScroll: Double(maxScroll))
    }

    private func syncQuarter(for scrollX: Double, startsPx: [Double], maxScroll: Double) {
        let nearest = StatsTimelineMath.activeQuarter(
            scrollX: scrollX,
            startsPx: startsPx,
            maxScroll: maxScroll
        )
        showQuarter(nearest)
    }

    /// Selects `quarter` on the switch for where the scroller already is.
    private func showQuarter(_ quarter: Int) {
        guard selectedQuarter != quarter else { return }
        quarterFromScroll = quarter
        selectedQuarter = quarter
    }
}

private nonisolated struct TimelinePreparedData: Equatable, Sendable {
    let shows: ProfileStats.Shows
    let year: Int
    let sortMode: ProfileStatsShowsGanttSection.SortMode
    let allSorted: [ProfileStats.ShowRow]
    let phoneTopRows: [ProfileStats.ShowRow]
    let wideTopRows: [ProfileStats.ShowRow]
    let monthTicks: [StatsTimelineMath.MonthTick]
    let startsPx: [Double]

    init(
        shows: ProfileStats.Shows,
        year: Int,
        sortMode: ProfileStatsShowsGanttSection.SortMode
    ) {
        self.shows = shows
        self.year = year
        self.sortMode = sortMode
        let sortByHours = sortMode == .hours
        self.allSorted = StatsTimelineMath.visibleRows(
            from: shows.items,
            sortByHours: sortByHours,
            cap: nil
        )
        self.phoneTopRows = StatsTimelineMath.visibleRows(
            from: shows.items,
            sortByHours: sortByHours,
            cap: StatsTimelineMath.phoneRowLimit
        )
        self.wideTopRows = StatsTimelineMath.visibleRows(
            from: shows.items,
            sortByHours: sortByHours,
            cap: StatsTimelineMath.wideRowLimit
        )
        let ticks = StatsTimelineMath.monthStarts(year: year)
        self.monthTicks = ticks
        self.startsPx = StatsTimelineMath.quarterStartsPx(year: year)
    }
}

private nonisolated struct PhoneGanttTrackContent: View, Equatable {
    let visible: [ProfileStats.ShowRow]
    let monthTicks: [StatsTimelineMath.MonthTick]
    let trackWidth: CGFloat
    let rowHeight: CGFloat
    let ghost: Bool

    static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.visible == rhs.visible
            && lhs.monthTicks == rhs.monthTicks
            && lhs.trackWidth == rhs.trackWidth
            && lhs.rowHeight == rhs.rowHeight
            && lhs.ghost == rhs.ghost
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ZStack(alignment: .topLeading) {
                ForEach(monthTicks, id: \.month) { tick in
                    Text(tick.fullLabel)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                        .padding(.leading, Spacing.s6)
                        .frame(height: 20, alignment: .center)
                        .overlay(alignment: .leading) {
                            Rectangle().fill(.white.opacity(0.14)).frame(width: 1)
                        }
                        .offset(x: CGFloat(tick.fraction) * trackWidth)
                }
            }
            .frame(width: trackWidth, height: 20, alignment: .leading)
            .accessibilityHidden(true)

            ZStack(alignment: .topLeading) {
                Canvas { context, size in
                    var gridPath = Path()
                    for tick in monthTicks {
                        let x = CGFloat(tick.fraction) * size.width
                        gridPath.addRect(CGRect(x: x, y: 0, width: 1, height: size.height))
                    }
                    context.fill(gridPath, with: .color(.white.opacity(0.05)))
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: 0) {
                    ForEach(visible) { row in
                        let route = SeriesRoute(id: row.seriesId, source: "profile-stats-shows", color: row.backdropColor)
                        NavigationLink(value: route) {
                            VStack(alignment: .leading, spacing: 0) {
                                Spacer(minLength: 0)
                                GanttTrackCanvas(
                                    row: row,
                                    monthTicks: [],
                                    gridLineOpacity: 0,
                                    barHeight: 6,
                                    dotSize: 10,
                                    tickHeight: 14,
                                    insetPerSide: 1,
                                    ghost: ghost
                                )
                                .equatable()
                                .frame(width: trackWidth, height: 16)
                            }
                            .padding(.vertical, 7)
                            .frame(width: trackWidth, height: rowHeight, alignment: .bottomLeading)
                            .contentShape(.rect)
                        }
                        .buttonStyle(TileButton())
                        .seriesZoomSource(route)
                        .accessibilityLabel("\(row.title), \(row.runtimeText)")
                    }
                }
            }
            .frame(width: trackWidth, alignment: .leading)
        }
        .frame(width: trackWidth, alignment: .leading)
    }
}

private nonisolated struct GanttTrackCanvas: View, Equatable {
    let row: ProfileStats.ShowRow
    let monthTicks: [StatsTimelineMath.MonthTick]
    let gridLineOpacity: Double
    let barHeight: CGFloat
    let dotSize: CGFloat
    let tickHeight: CGFloat
    let insetPerSide: CGFloat
    /// Loading: the row's whole track a flat ghost (the web's ghost track),
    /// no weeks, tick or cyan dot.
    var ghost = false

    static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.row == rhs.row
            && lhs.monthTicks == rhs.monthTicks
            && lhs.gridLineOpacity == rhs.gridLineOpacity
            && lhs.barHeight == rhs.barHeight
            && lhs.dotSize == rhs.dotSize
            && lhs.tickHeight == rhs.tickHeight
            && lhs.insetPerSide == rhs.insetPerSide
            && lhs.ghost == rhs.ghost
    }

    var body: some View {
        Canvas { context, size in
            if gridLineOpacity > 0 && !monthTicks.isEmpty {
                var gridPath = Path()
                for tick in monthTicks {
                    let x = CGFloat(tick.fraction) * size.width
                    gridPath.addRect(CGRect(x: x, y: 0, width: 1, height: size.height))
                }
                context.fill(gridPath, with: .color(.white.opacity(gridLineOpacity)))
            }

            let width = size.width
            if ghost {
                let track = CGRect(x: 0, y: (size.height - barHeight) / 2, width: width, height: barHeight)
                context.fill(Path(roundedRect: track, cornerRadius: barHeight / 2), with: .color(StatsGhost.fill))
                return
            }
            let weekWidth = width / CGFloat(StatsTimelineMath.weeksCount)
            let first = max(0, min(StatsTimelineMath.weeksCount - 1, row.firstWeek))
            let last = max(first + 1, min(StatsTimelineMath.weeksCount, row.lastWeek))
            let spanX = CGFloat(first) * weekWidth
            let spanW = max(weekWidth, CGFloat(last - first) * weekWidth)
            let barY = (size.height - barHeight) / 2
            let barRadius = CGSize(width: barHeight / 2, height: barHeight / 2)

            let spanRect = CGRect(x: spanX, y: barY, width: spanW, height: barHeight)
            context.fill(
                Path(roundedRect: spanRect, cornerSize: barRadius),
                with: .color(.white.opacity(0.12))
            )

            var activePath = Path()
            let activeWidth = max(2, weekWidth - insetPerSide * 2)
            for week in row.activeWeeks where week >= 0 && week < StatsTimelineMath.weeksCount {
                let x = CGFloat(week) * weekWidth + insetPerSide
                activePath.addRoundedRect(
                    in: CGRect(x: x, y: barY, width: activeWidth, height: barHeight),
                    cornerSize: barRadius
                )
            }
            context.fill(activePath, with: .color(.white))

            let endX = CGFloat(last) * weekWidth - (row.status == .stillWatching ? dotSize / 2 : 2)
            let clampedEndX = max(0, min(width - (row.status == .stillWatching ? dotSize : 2), endX))
            if row.status == .finished {
                let tickY = (size.height - tickHeight) / 2
                let tickRect = CGRect(x: clampedEndX, y: tickY, width: 2, height: tickHeight)
                context.fill(
                    Path(roundedRect: tickRect, cornerRadius: 1),
                    with: .color(.white.opacity(0.7))
                )
            } else {
                let dotY = (size.height - dotSize) / 2
                let dotRect = CGRect(x: clampedEndX, y: dotY, width: dotSize, height: dotSize)
                context.fill(Path(ellipseIn: dotRect), with: .color(Color.cyan))
            }
        }
        .accessibilityHidden(true)
    }
}
