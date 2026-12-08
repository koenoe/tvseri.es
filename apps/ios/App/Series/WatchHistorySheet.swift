import Artwork
import Core
import SwiftUI

/// Native Watch History editor matching web (`HistorySheet.tsx` + `SheetTop.tsx`):
/// - Full-screen cover on the editor surface (`color-mix(97% show ink, white)`)
/// - Title is `"Watch history"` inline with leading Close only (no `⋯` menu)
/// - Top chrome matches web: live progress track + counts, whole-series bar
///   (`series.title · N of M watched`, calendar date button, `Mark all watched`
///   / `Unmark all` pill), segmented 3-mode picker + `? Legend` button + hint
/// - **Open wide (`pose == .wide`):** two **independent** vertical `VStack`
///   columns split at `leadingPane` with the 40 pt fold gap (even seasons left,
///   odd seasons right) so expanding an inline date picker in one column never
///   stretches or pushes cards in the opposite column.
/// - **Closed & Held tall:** single-column stack.
struct WatchHistorySheet: View {
    private struct UpToTarget: Identifiable, Hashable {
        let id = UUID()
        let ref: Episode.Ref
    }

    private enum UnmarkScopeTarget: Equatable {
        case all
        case season(number: Int, name: String)

        var seasonNumber: Int? {
            switch self {
            case .all: nil
            case let .season(number, _): number
            }
        }

        var dialogTitle: String {
            switch self {
            case .all: "Unmark all episodes?"
            case let .season(_, name): "Unmark \(name)?"
            }
        }

        var actionTitle: String {
            switch self {
            case .all: "Unmark all"
            case .season: "Unmark season"
            }
        }
    }

    private enum InlineDateTarget: Equatable {
        case episode(season: Int, code: String)
        case episodeRun(season: Int, refs: [Episode.Ref], rangeText: String)
        case season(Int)
        case all
    }

    let page: SeriesPage
    let series: Series
    var initialSeason: Int? = nil
    let toast: ToastCenter
    /// True when presented as a native `.sheet` on Open Tall / Portrait
    /// (opens at `.medium` Liquid Glass and fades to the show's backdrop ink
    /// on scroll/expansion to `.large`, matching Cast & crew).
    var asSheet = false
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.closedCardDrag) private var closedCardDrag
    @AppStorage("tvseries.historySheet.mode") private var mode: HistoryEditMode = .mark
    @State private var showLegend = false
    @State private var detent: PresentationDetent = .medium
    @State private var failed = false
    @State private var busyCodes: Set<String> = []
    @State private var busyScope = false
    @State private var selectedBySeason: [Int: String] = [:]
    @State private var beforeAskTarget: Episode.Ref?
    @State private var inlineDate: InlineDateTarget?
    @State private var navUpToTarget: UpToTarget?
    @State private var inlineUpToTarget: UpToTarget?
    @State private var pendingUnmarkScope: UnmarkScopeTarget?
    @State private var confirmingUnmarkScope = false
    @State private var isPainting = false
    @State private var hapticTick = 0

    private var history: SeriesHistory? { page.history }
    private var resolvedSeries: Series { page.series ?? series }

    var body: some View {
        // Exact board `--k-editor-surface`: color-mix(in srgb, var(--k-show-ink) 97%, white)
        let ground = Color(ink: resolvedSeries.art.backdropColor).mix(with: .white, by: 0.03, in: .device)

        Group {
            if asSheet {
                NavigationStack {
                    sheetBody(ground: ground)
                        .background {
                            ground
                                .opacity(detent == .large ? 1 : 0)
                                .ignoresSafeArea()
                                .animation(.easeInOut(duration: 0.24), value: detent)
                        }
                        .containerBackground(.clear, for: .navigation)
                        .navigationTitle("Watch history")
                        .toolbarTitleDisplayMode(.inline)
                        .sheetChrome()
                        .toolbar {
                            SheetClose(action: onClose)
                        }
                        .navigationDestination(item: $navUpToTarget) { target in
                            ScrollView {
                                UpToPanelBody(
                                    page: page,
                                    series: resolvedSeries,
                                    initialTarget: target.ref,
                                    defaultWhen: .now,
                                    horizontalPadding: pose == .tall ? Spacing.s24 : Spacing.s20,
                                    toast: toast
                                ) {
                                    navUpToTarget = nil
                                    Task { await loadHistory(force: true) }
                                }
                            }
                            .scrollBounceBehavior(.basedOnSize)
                            .scrollIndicators(.hidden)
                            .containerBackground(AnyShapeStyle(ground), for: .navigation)
                            .navigationTitle("Which episode did you watch last?")
                            .toolbarTitleDisplayMode(.inline)
                            .sheetChrome()
                        }
                }
            } else {
                // Inside `ClosedBottomCard` / Open Wide modal: render the bar
                // directly without a nested `NavigationStack` so overlays never
                // interfere with the enclosing screen's stack. Swap inline to
                // `UpToPanelBody` rather than stacking a `.sheet`.
                VStack(spacing: 0) {
                    modalBar
                    if let target = inlineUpToTarget {
                        ScrollView {
                            UpToPanelBody(
                                page: page,
                                series: resolvedSeries,
                                initialTarget: target.ref,
                                defaultWhen: .now,
                                horizontalPadding: horizontalPadding,
                                toast: toast
                            ) {
                                inlineUpToTarget = nil
                                Task { await loadHistory(force: true) }
                            }
                        }
                        .scrollBounceBehavior(.basedOnSize)
                        .scrollIndicators(.hidden)
                        .onScrollGeometryChange(for: Bool.self) { geometry in
                            geometry.contentOffset.y + geometry.contentInsets.top > 12
                        } action: { _, scrolled in
                            if scrolled {
                                closedCardDrag?.onExpand?()
                            }
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else {
                        sheetBody(ground: ground)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                }
            }
        }
        .preferredColorScheme(.dark)
        .modifier(WatchHistorySheetPresentation(asSheet: asSheet, detent: $detent))
        .overlay {
            ToastOverlay(center: toast)
        }
        .confirmationDialog(
            pendingUnmarkScope?.dialogTitle ?? "",
            isPresented: $confirmingUnmarkScope,
            titleVisibility: .visible
        ) {
            if let target = pendingUnmarkScope {
                Button(target.actionTitle, role: .destructive) {
                    pendingUnmarkScope = nil
                    runUnmarkScope(season: target.seasonNumber)
                }
            }
            Button("Cancel", role: .cancel) {
                pendingUnmarkScope = nil
            }
        }
        .sensoryFeedback(.selection, trigger: hapticTick)
        .sensoryFeedback(.selection, trigger: mode)
        .sensoryFeedback(.selection, trigger: inlineDate != nil) { _, open in open }
        .onChange(of: asSheet) { _, isSheet in
            if isSheet, let target = inlineUpToTarget {
                inlineUpToTarget = nil
                navUpToTarget = target
            } else if !isSheet, let target = navUpToTarget {
                navUpToTarget = nil
                inlineUpToTarget = target
            }
        }
        .task { await loadHistory() }
    }

    @ViewBuilder
    private func sheetBody(ground: Color) -> some View {
        if let history {
            editorBody(history, ground: ground)
        } else if failed {
            RetryLine(message: .episodeUnavailable) {
                Task { await loadHistory() }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            loadingBody
        }
    }

    private var modalBar: some View {
        let showingUpTo = inlineUpToTarget != nil
        return ZStack {
            Text(showingUpTo ? "Which episode did you watch last?" : "Watch history")
                .kitFont(.body, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
                .padding(.horizontal, showingUpTo ? 132 : 68)

            HStack {
                if showingUpTo {
                    Button {
                        inlineUpToTarget = nil
                    } label: {
                        HStack(spacing: Spacing.s4) {
                            Image(systemName: "chevron.left")
                                .font(.system(size: 13, weight: .semibold))
                            Text("Watch history")
                                .kitFont(.bodySm, weight: .medium)
                        }
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s12)
                        .frame(minHeight: 36)
                        .glassEffect(.regular.interactive(), in: .capsule)
                        .padding(.vertical, 4)
                        .contentShape(.rect)
                        .padding(.vertical, -4)
                    }
                    .buttonStyle(.plain)
                } else {
                    CloseCircleButton(action: onClose)
                        .foregroundStyle(.white)
                }
                Spacer(minLength: 0)
            }
        }
        .frame(height: 52)
        .padding(.horizontal, pose == .closed ? Spacing.s12 : Spacing.s20)
        .padding(.top, closedCardDrag != nil ? Spacing.s20 : Spacing.s12)
        .padding(.bottom, Spacing.s4)
        .contentShape(.rect)
        .simultaneousGesture(
            DragGesture(minimumDistance: 8)
                .onChanged { value in
                    closedCardDrag?.onChanged(value.translation.height)
                }
                .onEnded { value in
                    closedCardDrag?.onEnded(value.translation.height, value.predictedEndTranslation.height)
                }
        )
    }

    private var horizontalPadding: CGFloat {
        pose == .closed ? Spacing.s12 : Spacing.page
    }

    private var cardInnerHorizontalPadding: CGFloat {
        pose == .closed ? Spacing.s12 : Spacing.s16
    }

    /// Compensates for `WideModalOverlay`'s outer `Spacing.s8` margin on Open Wide
    /// so masonry columns align cleanly at the physical hinge.
    private var wideLeadingColumnWidth: CGFloat? {
        leadingPane.map { max(0, $0 - (asSheet ? 0 : Spacing.s8)) }
    }

    // MARK: - Top progress, whole-series bar, and mode strip (web `SheetTop.tsx`)

    @ViewBuilder
    private var progressSubheader: some View {
        if let progress = page.me?.progress {
            ProgressLineLayout {
                MemberProgressTrack(progress: progress)
                MemberProgressPercent(percent: progress.percent)
                MemberProgressCaption(progress: progress, includePercent: false, showChevron: false)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Ghost(shape: Capsule()).frame(height: 4)
                Ghost(shape: Capsule()).frame(width: 170, height: 14)
            }
            .frame(maxWidth: .infinity, minHeight: 28, alignment: .leading)
            .ghostPulse()
        }
    }

    private func wholeSeriesCard(_ history: SeriesHistory) -> some View {
        let allComplete = history.isComplete
        let openRefs = history.openEpisodes(inSeason: nil)
        let nothingOpen = openRefs.isEmpty

        return VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: Spacing.s8) {
                if pose == .closed {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(resolvedSeries.title)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        Text(verbatim: "\(history.watchedCount) of \(history.airedCount) watched")
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                    .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
                } else {
                    HStack(spacing: 0) {
                        Text(resolvedSeries.title)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        Text(verbatim: " · \(history.watchedCount) of \(history.airedCount) watched")
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                    .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
                }

                Button {
                    withAnimation(.snappy(duration: 0.25)) {
                        inlineDate = inlineDate == .all ? nil : .all
                    }
                } label: {
                    GlyphIcon(glyph: .calendar13, size: 15)
                        .foregroundStyle(.white)
                        .frame(width: 32, height: 32)
                        .background(.white.opacity(0.08), in: .circle)
                        .overlay {
                            Circle().strokeBorder(.white.opacity(0.16), lineWidth: 1)
                        }
                        .padding(.vertical, 6)
                        .contentShape(.rect)
                        .padding(.vertical, -6)
                }
                .buttonStyle(.plain)
                .disabled(nothingOpen || busyScope)
                .opacity(nothingOpen ? 0.3 : 1)
                .accessibilityLabel("When did you watch \(resolvedSeries.title)?")

                Button {
                    if history.allAiredSkipped {
                        toast.show(MarkingCopy.allSkippedMessage())
                    } else if allComplete {
                        pendingUnmarkScope = .all
                        confirmingUnmarkScope = true
                    } else {
                        runMarkScope(season: nil, when: .now)
                    }
                } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(
                            systemName: allComplete ? "eye.fill" : "eye",
                            size: 14,
                            weight: .medium
                        )
                        .accessibilityHidden(true)
                        Text(allComplete ? "Unmark all" : (pose == .closed ? "Mark all" : "Mark all watched"))
                            .kitFont(.caption, weight: .medium)
                            .lineLimit(1)
                    }
                    .foregroundStyle(.white)
                    .padding(.leading, 10)
                    .padding(.trailing, 14)
                    .frame(height: 32)
                    .background(.white.opacity(0.08), in: .capsule)
                    .overlay {
                        Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 1)
                    }
                    .padding(.vertical, 6)
                    .contentShape(.rect)
                    .padding(.vertical, -6)
                }
                .buttonStyle(.plain)
                .disabled(history.airedCount == 0 || busyScope)
                .opacity(history.airedCount == 0 ? 0.3 : 1)
                .accessibilityLabel(allComplete ? "Unmark the whole series" : "Mark the whole series watched")
            }
            .frame(minHeight: 44)

            if inlineDate == .all {
                InlineDatePanel(
                    title: "When did you watch \(resolvedSeries.title)?",
                    subtitle: "One date for all \(openRefs.count) open episodes",
                    isBulk: true,
                    isWatched: history.watchedCount > 0,
                    allowSkip: false,
                    wideSplit: pose == .wide,
                    onPickWhen: { when in
                        inlineDate = nil
                        applyScopeDate(season: nil, history: history, when: when)
                    },
                    onToggleSkip: {},
                    onUnmark: {
                        inlineDate = nil
                        pendingUnmarkScope = .all
                        confirmingUnmarkScope = true
                    },
                    onCancel: {
                        withAnimation(.snappy(duration: 0.22)) { inlineDate = nil }
                    }
                )
                .environment(\.leadingPane, wideLeadingColumnWidth.map { max(0, $0 - cardInnerHorizontalPadding) })
                .transition(.opacity)
            }
        }
        .padding(.horizontal, cardInnerHorizontalPadding)
        .padding(.vertical, Spacing.s8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
    }

    private var legendToggleButton: some View {
        Button {
            withAnimation(.snappy(duration: 0.22)) {
                showLegend.toggle()
            }
        } label: {
            HStack(spacing: Spacing.s6) {
                Image(systemName: "questionmark.circle")
                    .font(.system(size: 14, weight: .medium))
                Text("Legend")
                    .kitFont(.bodySm, weight: .medium)
            }
            .foregroundStyle(showLegend ? .white : .white.opacity(0.7))
            .padding(.horizontal, Spacing.s12 - Spacing.s2)
            .frame(height: 32)
            .background(showLegend ? .white.opacity(0.1) : .clear, in: RoundedRectangle(cornerRadius: 8))
            .padding(.vertical, 6)
            .contentShape(.rect)
            .padding(.vertical, -6)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(showLegend ? "Hide legend" : "Show legend")
    }

    private func modeStrip(disabled: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            if pose == .closed {
                Picker("Edit mode", selection: $mode) {
                    ForEach(HistoryEditMode.allCases) { item in
                        Text(item.compactLabel).tag(item)
                    }
                }
                .pickerStyle(.segmented)
                .disabled(disabled)
                .onChange(of: mode) { _, _ in
                    inlineDate = nil
                }

                HStack(alignment: .top, spacing: Spacing.s8) {
                    Text(mode.hint)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(2, reservesSpace: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    legendToggleButton
                        .disabled(disabled)
                }
            } else {
                HStack(spacing: Spacing.s16) {
                    Picker("Edit mode", selection: $mode) {
                        ForEach(HistoryEditMode.allCases) { item in
                            Text(item.label).tag(item)
                        }
                    }
                    .pickerStyle(.segmented)
                    .frame(maxWidth: 420)
                    .disabled(disabled)
                    .onChange(of: mode) { _, _ in
                        inlineDate = nil
                    }

                    Spacer(minLength: 0)

                    legendToggleButton
                        .disabled(disabled)
                }

                Text(mode.hint)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    // MARK: - Immediate loading skeleton (zero spinner flash, matches real chrome)

    private var loadingBody: some View {
        let wide = pose == .wide
        let placeholderSeasons = resolvedSeries.seasons.isEmpty
            ? [Series.SeasonOption(name: "Season 1", number: 1, sub: "10 episodes")]
            : resolvedSeries.seasons

        return ScrollView {
            VStack(alignment: .leading, spacing: wide ? Spacing.s20 : Spacing.s16) {
                progressSubheader

                HStack(spacing: Spacing.s8) {
                    Text(resolvedSeries.title)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                    Ghost(shape: Capsule()).frame(width: 90, height: 14)
                    Spacer(minLength: 0)
                    Ghost(shape: Circle()).frame(width: 32, height: 32)
                    Ghost(shape: Capsule()).frame(width: pose == .closed ? 80 : 126, height: 32)
                }
                .frame(minHeight: 44)
                .padding(.horizontal, cardInnerHorizontalPadding)
                .padding(.vertical, Spacing.s8)
                .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
                .ghostPulse()

                modeStrip(disabled: true)

                if wide {
                    let left = placeholderSeasons.enumerated().filter { $0.offset.isMultiple(of: 2) }.map(\.element)
                    let right = placeholderSeasons.enumerated().filter { !$0.offset.isMultiple(of: 2) }.map(\.element)
                    HStack(alignment: .top, spacing: Spacing.foldGap) {
                        VStack(alignment: .leading, spacing: Spacing.s24) {
                            ForEach(left) { season in
                                seasonCardGhost(name: season.name)
                            }
                        }
                        .frame(width: wideLeadingColumnWidth, alignment: .top)

                        VStack(alignment: .leading, spacing: Spacing.s24) {
                            ForEach(right) { season in
                                seasonCardGhost(name: season.name)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .top)
                    }
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s16) {
                        ForEach(placeholderSeasons) { season in
                            seasonCardGhost(name: season.name)
                        }
                    }
                }
            }
            .padding(.horizontal, horizontalPadding)
            .padding(.top, Spacing.s12)
            .padding(.bottom, Spacing.s48)
        }
        .scrollIndicators(.hidden)
        .onScrollGeometryChange(for: Bool.self) { geometry in
            geometry.contentOffset.y + geometry.contentInsets.top > 12
        } action: { _, scrolled in
            if scrolled {
                closedCardDrag?.onExpand?()
            }
        }
    }

    private func seasonCardGhost(name: String) -> some View {
        let chipColumns = Array(
            repeating: GridItem(.flexible(), spacing: pose == .closed ? Spacing.s6 : Spacing.s8),
            count: 5
        )
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: Spacing.s8) {
                Text(name)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                Ghost(shape: Capsule()).frame(width: 48, height: 14)
                Spacer(minLength: Spacing.s4)
                Ghost(shape: Circle()).frame(width: 32, height: 32)
                Ghost(shape: Capsule()).frame(width: pose == .closed ? 76 : 112, height: 32)
            }
            .frame(minHeight: 44)

            LazyVGrid(columns: chipColumns, spacing: pose == .closed ? Spacing.s6 : Spacing.s8) {
                ForEach(0..<10, id: \.self) { _ in
                    Ghost(shape: RoundedRectangle(cornerRadius: 9))
                        .frame(height: 30)
                }
            }
            .padding(.vertical, Spacing.s6)
        }
        .padding(.top, Spacing.s8)
        .padding(.horizontal, cardInnerHorizontalPadding)
        .padding(.bottom, Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
        .ghostPulse()
        .accessibilityHidden(true)
    }

    // MARK: - Independent two-display masonry (Open Wide) & single column (Closed / Tall)

    private func editorBody(_ history: SeriesHistory, ground: Color) -> some View {
        let wide = pose == .wide

        return ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: wide ? Spacing.s20 : Spacing.s16) {
                    progressSubheader

                    wholeSeriesCard(history)

                    modeStrip()

                    if showLegend {
                        legendBox(ground: ground)
                            .transition(.opacity)
                    }

                    // Independent 2-column masonry open wide: expanding an inline
                    // date panel in one column never stretches or shifts the other.
                    if wide {
                        let leftSeasons = history.seasons.enumerated().filter { $0.offset.isMultiple(of: 2) }.map(\.element)
                        let rightSeasons = history.seasons.enumerated().filter { !$0.offset.isMultiple(of: 2) }.map(\.element)
                        HStack(alignment: .top, spacing: Spacing.foldGap) {
                            VStack(alignment: .leading, spacing: Spacing.s24) {
                                ForEach(leftSeasons) { season in
                                    seasonCard(season, ground: ground)
                                        .id(season.seasonNumber)
                                }
                            }
                            .frame(width: wideLeadingColumnWidth, alignment: .top)

                            VStack(alignment: .leading, spacing: Spacing.s24) {
                                ForEach(rightSeasons) { season in
                                    seasonCard(season, ground: ground)
                                        .id(season.seasonNumber)
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .top)
                        }
                    } else {
                        VStack(alignment: .leading, spacing: Spacing.s16) {
                            ForEach(history.seasons) { season in
                                seasonCard(season, ground: ground)
                                    .id(season.seasonNumber)
                            }
                        }
                    }

                    if history.neverAskBefore {
                        neverAskNote
                    }
                }
                .padding(.horizontal, horizontalPadding)
                .padding(.top, Spacing.s12)
                .padding(.bottom, Spacing.s48)
            }
            .scrollIndicators(.hidden)
            .scrollDisabled(isPainting)
            .onScrollGeometryChange(for: Bool.self) { geometry in
                geometry.contentOffset.y + geometry.contentInsets.top > 12
            } action: { _, scrolled in
                if scrolled {
                    closedCardDrag?.onExpand?()
                }
            }
            .onAppear {
                if let initialSeason,
                   initialSeason != history.seasons.first?.seasonNumber {
                    proxy.scrollTo(initialSeason, anchor: .top)
                }
            }
        }
    }

    // MARK: - Season card (`Show-history-episode.dc.html`)

    private func seasonCard(_ season: SeriesHistory.SeasonGroup, ground: Color) -> some View {
        let nextUp = page.me?.nextUp
        let selectedCode = selectedBySeason[season.seasonNumber]
        let selectedEpisode = selectedCode.flatMap { code in
            season.episodes.first { $0.code == code }
        }
        let inlineEpisode: SeriesHistory.EpisodeItem? = if case let .episode(s, code) = inlineDate, s == season.seasonNumber {
            season.episodes.first { $0.code == code }
        } else {
            nil
        }
        let inlineRun: (refs: [Episode.Ref], rangeText: String)? = if case let .episodeRun(s, refs, text) = inlineDate, s == season.seasonNumber {
            (refs, text)
        } else {
            nil
        }
        let inlineSeasonDate = inlineDate == .season(season.seasonNumber)
        var highlightedCodes: Set<String> = []
        if let inlineEpisode { highlightedCodes.insert(inlineEpisode.code) }
        if let inlineRun {
            highlightedCodes.formUnion(inlineRun.refs.map(\.code))
        }

        return VStack(alignment: .leading, spacing: Spacing.s8) {
            // 44 pt header row: Season N, count, bordered 32×32 calendar button, bordered Season toggle
            HStack(spacing: Spacing.s8) {
                Text(season.name)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                Text(verbatim: "\(season.watchedCount) of \(season.airedCount)")
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                Spacer(minLength: Spacing.s4)

                // Board `k-borderedbtn k-xs` 32×32 calendar button
                Button {
                    withAnimation(.snappy(duration: 0.25)) {
                        inlineDate = inlineSeasonDate ? nil : .season(season.seasonNumber)
                    }
                } label: {
                    GlyphIcon(glyph: .calendar13, size: 15)
                        .foregroundStyle(.white)
                        .frame(width: 32, height: 32)
                        .background(.white.opacity(0.08), in: .circle)
                        .overlay {
                            Circle().strokeBorder(.white.opacity(0.16), lineWidth: 1)
                        }
                        .padding(.vertical, 6)
                        .contentShape(.rect)
                        .padding(.vertical, -6)
                }
                .buttonStyle(.plain)
                .disabled(season.airedCount == 0 || busyScope)
                .opacity(season.airedCount == 0 ? 0.3 : 1)
                .accessibilityLabel("One date for \(season.name)")

                // Board `k-borderedbtn k-xs k-has-icon`: "Mark season" / "Unmark season" (closed: "Season")
                Button {
                    if season.allAiredSkipped {
                        toast.show(MarkingCopy.allSkippedMessage(season: season.name))
                    } else if season.allAiredWatched {
                        pendingUnmarkScope = .season(number: season.seasonNumber, name: season.name)
                        confirmingUnmarkScope = true
                    } else {
                        runMarkScope(season: season.seasonNumber, when: .now)
                    }
                } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(
                            systemName: season.allAiredWatched ? "eye.fill" : "eye",
                            size: 14,
                            weight: .medium
                        )
                        .accessibilityHidden(true)
                        Text(seasonToggleLabel(season))
                            .kitFont(.caption, weight: .medium)
                            .lineLimit(1)
                    }
                    .foregroundStyle(.white)
                    .padding(.leading, 10)
                    .padding(.trailing, 14)
                    .frame(height: 32)
                    .background(.white.opacity(0.08), in: .capsule)
                    .overlay {
                        Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 1)
                    }
                    .padding(.vertical, 6)
                    .contentShape(.rect)
                    .padding(.vertical, -6)
                }
                .buttonStyle(.plain)
                .disabled(season.airedCount == 0 || busyScope)
                .opacity(season.airedCount == 0 ? 0.3 : 1)
                .accessibilityLabel(season.allAiredWatched ? "Unmark \(season.name)" : "Mark \(season.name) watched")
            }
            .frame(minHeight: 44)

            // 5-column equal-width MarkChip grid with drag-to-paint runs
            ChipPaintGrid(
                season: season,
                mode: mode,
                nextUp: nextUp,
                busyCodes: busyCodes,
                highlightedCodes: highlightedCodes,
                groundColor: ground,
                onTap: { episode in
                    handleChipTap(episode, season: season.seasonNumber)
                },
                onCommit: { commit in
                    handlePaintCommit(commit, season: season.seasonNumber)
                },
                onPaintingChange: { painting in
                    isPainting = painting
                }
            )

            // Inline date panel under the chips (exact board `Closed · Tap sets a date, inline`)
            if let inlineEpisode {
                let status = inlineEpisode.statusLine()
                let sub = inlineEpisode.title.isEmpty
                    ? "\(inlineEpisode.code) · \(status)"
                    : "\(inlineEpisode.code) · \(inlineEpisode.title) · \(status)"
                InlineDatePanel(
                    title: "When did you watch \(MarkChip.episodeLabel(inlineEpisode.episodeNumber))?",
                    subtitle: sub,
                    airDate: inlineEpisode.airDate,
                    airDateText: inlineEpisode.airDateText,
                    isWatched: inlineEpisode.isWatched,
                    isSkipped: inlineEpisode.mark == .skipped,
                    allowSkip: true,
                    activeChoice: inlineEpisode.activeDateChoice(),
                    initialDate: inlineEpisode.watchedAt.map { Date(timeIntervalSince1970: Double($0) / 1000) },
                    onPickWhen: { when in
                        inlineDate = nil
                        applyEpisodeDate(inlineEpisode, season: season.seasonNumber, when: when)
                    },
                    onToggleSkip: {
                        inlineDate = nil
                        toggleSkip(inlineEpisode, season: season.seasonNumber)
                    },
                    onUnmark: {
                        inlineDate = nil
                        if inlineEpisode.mark == .skipped {
                            toggleSkip(inlineEpisode, season: season.seasonNumber)
                        } else {
                            toggleWatch(inlineEpisode, season: season.seasonNumber)
                        }
                    },
                    onCancel: {
                        withAnimation(.snappy(duration: 0.22)) { inlineDate = nil }
                    }
                )
                .environment(\.leadingPane, wideLeadingColumnWidth.map { max(0, $0 - cardInnerHorizontalPadding) })
                .transition(.opacity)
            } else if let inlineRun {
                let word = inlineRun.refs.count == 1 ? "episode" : "episodes"
                let runHasWatched = season.episodes.contains { ep in
                    inlineRun.refs.contains { $0.episodeNumber == ep.episodeNumber } && (ep.isWatched || ep.mark == .skipped)
                }
                InlineDatePanel(
                    title: "When did you watch \(inlineRun.rangeText)?",
                    subtitle: "One date for all \(inlineRun.refs.count) \(word)",
                    isBulk: true,
                    isWatched: runHasWatched,
                    allowSkip: true,
                    onPickWhen: { when in
                        inlineDate = nil
                        applyRunDate(refs: inlineRun.refs, rangeText: inlineRun.rangeText, when: when)
                    },
                    onToggleSkip: {
                        inlineDate = nil
                        skipRefs(inlineRun.refs)
                    },
                    onUnmark: {
                        inlineDate = nil
                        unmarkRefs(inlineRun.refs, rangeText: inlineRun.rangeText)
                    },
                    onCancel: {
                        withAnimation(.snappy(duration: 0.22)) { inlineDate = nil }
                    }
                )
                .environment(\.leadingPane, wideLeadingColumnWidth.map { max(0, $0 - cardInnerHorizontalPadding) })
                .transition(.opacity)
            } else if inlineSeasonDate, let history {
                let openRefs = history.openEpisodes(inSeason: season.seasonNumber)
                let skippedRefs = season.episodes
                    .filter { $0.isAired && $0.mark == .skipped }
                    .map { Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: $0.episodeNumber) }
                let allSkipped = openRefs.isEmpty && !skippedRefs.isEmpty
                let allAiredCount = history.airedNonSkippedEpisodes(inSeason: season.seasonNumber).count
                let word = allAiredCount == 1 ? "episode" : "episodes"
                InlineDatePanel(
                    title: "When did you watch \(season.name)?",
                    subtitle: "One date for all \(allAiredCount) \(word)",
                    isBulk: true,
                    isWatched: season.watchedCount > 0,
                    isSkipped: allSkipped,
                    allowSkip: !openRefs.isEmpty || !skippedRefs.isEmpty,
                    onPickWhen: { when in
                        inlineDate = nil
                        applyScopeDate(season: season.seasonNumber, history: history, when: when)
                    },
                    onToggleSkip: {
                        inlineDate = nil
                        if allSkipped {
                            unskipRefs(skippedRefs)
                        } else {
                            skipRefs(openRefs)
                        }
                    },
                    onUnmark: {
                        inlineDate = nil
                        pendingUnmarkScope = .season(number: season.seasonNumber, name: season.name)
                        confirmingUnmarkScope = true
                    },
                    onCancel: {
                        withAnimation(.snappy(duration: 0.22)) { inlineDate = nil }
                    }
                )
                .environment(\.leadingPane, wideLeadingColumnWidth.map { max(0, $0 - cardInnerHorizontalPadding) })
                .transition(.opacity)
            } else if let askTarget = beforeAskTarget,
                      askTarget.seasonNumber == season.seasonNumber,
                      let history,
                      !history.neverAskBefore {
                let openBefore = history.openEpisodes(before: askTarget)
                if !openBefore.isEmpty {
                    beforeAskCard(target: askTarget, before: openBefore)
                        .padding(.top, Spacing.s4)
                        .transition(.opacity)
                }
            } else if let selectedEpisode {
                detailLine(selectedEpisode, season: season.seasonNumber)
                    .padding(.top, Spacing.s4)
                    .transition(.opacity)
            }
        }
        .padding(.top, Spacing.s8)
        .padding(.horizontal, cardInnerHorizontalPadding)
        .padding(.bottom, Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
    }

    private func seasonToggleLabel(_ season: SeriesHistory.SeasonGroup) -> String {
        if pose == .closed { return "Season" }
        return season.allAiredWatched ? "Unmark season" : "Mark season"
    }

    /// Web's `BeforeAsk.tsx`: shown inline inside the season card when marking
    /// a later episode while earlier aired episodes are still unwatched.
    private func beforeAskCard(target: Episode.Ref, before: [Episode.Ref]) -> some View {
        return VStack(alignment: .leading, spacing: Spacing.s8 + Spacing.s2) {
            Text(verbatim: "Mark the \(before.count) before \(target.code) too?")
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)

            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                Button("Yes, just now") {
                    beforeAskTarget = nil
                    markBeforeEpisodes(before, when: .now)
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.black.opacity(0.9))
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 30)
                .background(.white, in: .capsule)
                .padding(.vertical, Spacing.s6 + 1)
                .contentShape(.rect)
                .padding(.vertical, -(Spacing.s6 + 1))
                .buttonStyle(.plain)

                Button("Yes, release dates") {
                    beforeAskTarget = nil
                    markBeforeEpisodes(before, when: .localRelease())
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 30)
                .background(.white.opacity(0.08), in: .capsule)
                .padding(.vertical, Spacing.s6 + 1)
                .contentShape(.rect)
                .padding(.vertical, -(Spacing.s6 + 1))
                .buttonStyle(.plain)

                Button("No") {
                    withAnimation(.snappy(duration: 0.2)) { beforeAskTarget = nil }
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 30)
                .background(.white.opacity(0.08), in: .capsule)
                .padding(.vertical, Spacing.s6 + 1)
                .contentShape(.rect)
                .padding(.vertical, -(Spacing.s6 + 1))
                .buttonStyle(.plain)

                Button("Never for this series") {
                    beforeAskTarget = nil
                    Task {
                        _ = try? await page.apply(.prefs(.init(neverAskBefore: true)))
                        toast.show(MarkingCopy.neverAskMessage(title: resolvedSeries.title), undoLabel: "Undo") {
                            _ = try? await page.apply(.prefs(.init(neverAskBefore: false)))
                        }
                    }
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white.opacity(0.8))
                .padding(.horizontal, Spacing.s8)
                .frame(minWidth: 44, minHeight: 44)
                .contentShape(.rect)
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, Spacing.s12)
        .padding(.vertical, Spacing.s8 + Spacing.s2)
        .background(.black.opacity(0.22), in: RoundedRectangle(cornerRadius: 12))
    }

    private func markBeforeEpisodes(_ refs: [Episode.Ref], when: MarkWhen) {
        let word = refs.count == 1 ? "episode" : "episodes"
        let items = refs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: when) }
        runBusyCodes(
            Set(refs.map(\.code)),
            command: .markEpisodes(items),
            toastMessage: "Marked \(refs.count) earlier \(word) watched",
            undo: .unmarkEpisodes(refs),
            failureMessage: MarkingCopy.errorMessage
        )
    }

    /// Inline `DetailLine.tsx` (`bg-black/20`, `rounded-14`): shown under the
    /// chips after tapping an episode in `Tap marks` mode.
    private func detailLine(_ episode: SeriesHistory.EpisodeItem, season: Int) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            HStack(spacing: Spacing.s6) {
                Text(verbatim: episode.title.isEmpty ? episode.code : "\(episode.code) · \(episode.title)")
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                if episode.isWatched, let source = episode.source {
                    HStack(spacing: Spacing.s4) {
                        if let logo = source.logo, !logo.isEmpty {
                            LogoMark(url: logo, slot: .icon) {
                                EmptyView()
                            }
                            .frame(width: 12, height: 12)
                            .clipShape(.circle)
                        }
                        Text(source.label)
                            .kitFont(.caption, weight: .medium)
                            .foregroundStyle(.white.opacity(0.75))
                            .lineLimit(1)
                    }
                    .padding(.horizontal, Spacing.s8)
                    .frame(height: 20)
                    .background(.white.opacity(0.1), in: .capsule)
                }
            }
            HStack(spacing: Spacing.s12) {
                Text(episode.statusLine())
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                Spacer(minLength: Spacing.s8)
                if episode.isAired {
                    Button(episode.isWatched ? "Change date" : "Add a date") {
                        withAnimation(.snappy(duration: 0.25)) {
                            inlineDate = .episode(season: season, code: episode.code)
                        }
                    }
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white.opacity(0.85))
                    .padding(.horizontal, Spacing.s8)
                    .frame(minWidth: 44, minHeight: 44)
                    .contentShape(.rect)
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(.horizontal, Spacing.s12 + Spacing.s2)
        .padding(.vertical, Spacing.s12)
        .background(.black.opacity(0.2), in: RoundedRectangle(cornerRadius: 12))
    }

    private func legendBox(ground: Color) -> some View {
        let items: [(code: String, state: MarkChip.State, label: String, isNew: Bool)] = [
            ("E04", .open, "Not watched", false),
            ("E01", .watched, "Watched", false),
            ("E03", .undated, "Watched · don’t remember when", true),
            ("E05", .next, "Next up", false),
            ("E06", .skipped, "Skipped", true),
        ]
        let columns = pose == .closed
            ? [GridItem(.flexible(), alignment: .leading)]
            : [GridItem(.flexible(), alignment: .leading), GridItem(.flexible(), alignment: .leading)]

        return LazyVGrid(columns: columns, alignment: .leading, spacing: 10) {
            ForEach(items, id: \.code) { item in
                HStack(spacing: Spacing.s8) {
                    MarkChip(label: item.code, state: item.state, groundColor: ground, compact: true)
                        .frame(width: 56)
                    HStack(spacing: Spacing.s6) {
                        Text(item.label)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                        if item.isNew {
                            Text("New")
                                .kitFont(.overline)
                                .foregroundStyle(.white.opacity(0.8))
                                .padding(.horizontal, Spacing.s6)
                                .frame(height: 18)
                                .background(.white.opacity(0.12), in: .capsule)
                        }
                    }
                }
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12 + Spacing.s2)
        .background(.black.opacity(0.2), in: RoundedRectangle(cornerRadius: 14))
    }

    private var neverAskNote: some View {
        HStack(spacing: Spacing.s8) {
            Text("Not asking about earlier episodes of \(resolvedSeries.title)")
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
            Spacer(minLength: 0)
            Button("Ask again") {
                Task {
                    _ = try? await page.apply(.prefs(.init(neverAskBefore: false)))
                    await loadHistory(force: true)
                }
            }
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.white.opacity(0.85))
            .padding(.horizontal, Spacing.s8)
            .frame(minWidth: 44, minHeight: 44)
            .contentShape(.rect)
            .buttonStyle(.plain)
        }
        .padding(.horizontal, Spacing.s20)
        .padding(.vertical, Spacing.s12 + Spacing.s2)
        .background(.white.opacity(0.03), in: RoundedRectangle(cornerRadius: 16))
    }

    // MARK: - Actions

    private func runBusyCodes(
        _ codes: Set<String>,
        commands: [SeriesMarkCommand],
        toastMessage: String? = nil,
        undo: [SeriesMarkCommand] = [],
        failureMessage: String
    ) {
        busyCodes.formUnion(codes)
        hapticTick += 1
        Task {
            defer { busyCodes.subtract(codes) }
            do {
                _ = try await page.applyAll(commands)
                if let toastMessage {
                    if !undo.isEmpty {
                        toast.show(toastMessage, undoLabel: "Undo") {
                            _ = try? await page.applyAll(undo)
                        }
                    } else {
                        toast.show(toastMessage)
                    }
                }
            } catch {
                toast.show(failureMessage)
            }
        }
    }

    private func runBusyCodes(
        _ codes: Set<String>,
        command: SeriesMarkCommand,
        toastMessage: String? = nil,
        undo: SeriesMarkCommand? = nil,
        failureMessage: String
    ) {
        runBusyCodes(
            codes,
            commands: [command],
            toastMessage: toastMessage,
            undo: undo.map { [$0] } ?? [],
            failureMessage: failureMessage
        )
    }

    private func runScopeMutation(
        command: SeriesMarkCommand,
        toastMessage: String,
        undo: [SeriesMarkCommand],
        failureMessage: String
    ) {
        busyScope = true
        hapticTick += 1
        Task {
            defer { busyScope = false }
            do {
                _ = try await page.apply(command)
                if !undo.isEmpty {
                    toast.show(toastMessage, undoLabel: "Undo") {
                        _ = try? await page.applyAll(undo)
                    }
                } else {
                    toast.show(toastMessage)
                }
            } catch {
                toast.show(failureMessage, isError: true)
            }
        }
    }

    private func handlePaintCommit(_ commit: ChipPaintCommit, season: Int) {
        let currentSeasonEpisodes = history?.seasons.first(where: { $0.seasonNumber == season })?.episodes ?? []
        switch commit {
        case let .paint(refs, direction, _):
            let codes = Set(refs.map(\.code))
            let items = refs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: .now) }
            if direction == .mark {
                let skippedCodes = currentSeasonEpisodes
                    .filter { codes.contains($0.code) && $0.mark == .skipped }
                    .map(\.code)
                var undoCmds: [SeriesMarkCommand] = [.unmarkEpisodes(refs)]
                if !skippedCodes.isEmpty {
                    undoCmds.append(.prefs(.init(skip: skippedCodes)))
                }
                runBusyCodes(
                    codes,
                    commands: [.markEpisodes(items)],
                    toastMessage: MarkingCopy.markedMessage(what: MarkingCopy.episodeRun(refs), when: "Just now"),
                    undo: undoCmds,
                    failureMessage: MarkingCopy.errorMessage
                )
            } else {
                let prior = history?.restoreItems(for: refs) ?? []
                let restore = prior.isEmpty ? items : prior
                runBusyCodes(
                    codes,
                    command: .unmarkEpisodes(refs),
                    toastMessage: MarkingCopy.unmarkedRunMessage(refs),
                    undo: .markEpisodes(restore),
                    failureMessage: MarkingCopy.errorMessage
                )
            }
        case let .dateRun(refs, rangeText):
            withAnimation(.snappy(duration: 0.25)) {
                inlineDate = .episodeRun(season: season, refs: refs, rangeText: rangeText)
            }
        }
    }

    private func applyRunDate(refs: [Episode.Ref], rangeText: String, when: MarkWhen) {
        let items = refs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: when) }
        let prior = history?.restoreItems(for: refs) ?? []
        let priorSet = Set(prior.map { Episode.Ref(seasonNumber: $0.seasonNumber, episodeNumber: $0.episodeNumber) })
        let wasUnwatched = refs.filter { !priorSet.contains($0) }
        var undoCommands: [SeriesMarkCommand] = []
        if !prior.isEmpty { undoCommands.append(.markEpisodes(prior)) }
        if !wasUnwatched.isEmpty { undoCommands.append(.unmarkEpisodes(wasUnwatched)) }
        runBusyCodes(
            Set(refs.map(\.code)),
            commands: [.markEpisodes(items)],
            toastMessage: MarkingCopy.markedMessage(what: rangeText, when: whenLabel(when)),
            undo: undoCommands,
            failureMessage: MarkingCopy.errorMessage
        )
    }

    private func applyScopeDate(season: Int?, history: SeriesHistory, when: MarkWhen) {
        let (command, undo) = history.scopeDateCommand(season: season, when: when)
        let label = season.map { "Season \($0)" } ?? MarkingCopy.wholeShow
        if case let .markEpisodes(items) = command {
            runBusyCodes(
                Set(items.map { Episode.Ref.formatCode(season: $0.seasonNumber, episode: $0.episodeNumber) }),
                commands: [command],
                toastMessage: MarkingCopy.markedMessage(what: label, when: whenLabel(when)),
                undo: undo,
                failureMessage: MarkingCopy.errorMessage
            )
        } else {
            runScopeMutation(
                command: command,
                toastMessage: MarkingCopy.markedMessage(what: label, when: whenLabel(when)),
                undo: undo,
                failureMessage: MarkingCopy.errorMessage
            )
        }
    }

    private func skipRefs(_ refs: [Episode.Ref]) {
        guard !refs.isEmpty else { return }
        let codes = refs.map(\.code)
        let watchedPrior = history?.restoreItems(for: refs) ?? []
        let watchedRefs = watchedPrior.map { Episode.Ref(seasonNumber: $0.seasonNumber, episodeNumber: $0.episodeNumber) }
        var commands: [SeriesMarkCommand] = []
        if !watchedRefs.isEmpty { commands.append(.unmarkEpisodes(watchedRefs)) }
        commands.append(.prefs(.init(skip: codes)))
        var undoCommands: [SeriesMarkCommand] = [.prefs(.init(unskip: codes))]
        if !watchedPrior.isEmpty { undoCommands.append(.markEpisodes(watchedPrior)) }
        let what = refs.count == 1 ? refs[0].code : MarkingCopy.episodeRun(refs)
        runBusyCodes(
            Set(codes),
            commands: commands,
            toastMessage: MarkingCopy.skippedMessage(what),
            undo: undoCommands,
            failureMessage: MarkingCopy.errorMessage
        )
    }

    private func unskipRefs(_ refs: [Episode.Ref]) {
        guard !refs.isEmpty else { return }
        let codes = refs.map(\.code)
        let what = refs.count == 1 ? refs[0].code : MarkingCopy.episodeRun(refs)
        runBusyCodes(
            Set(codes),
            command: .prefs(.init(unskip: codes)),
            toastMessage: MarkingCopy.unskippedMessage(what),
            undo: .prefs(.init(skip: codes)),
            failureMessage: MarkingCopy.errorMessage
        )
    }

    private func unmarkRefs(_ refs: [Episode.Ref], rangeText: String) {
        guard !refs.isEmpty else { return }
        let prior = history?.restoreItems(for: refs) ?? []
        let restore = prior.isEmpty
            ? refs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: .now) }
            : prior
        runBusyCodes(
            Set(refs.map(\.code)),
            command: .unmarkEpisodes(refs),
            toastMessage: "Unmarked \(rangeText)",
            undo: .markEpisodes(restore),
            failureMessage: MarkingCopy.errorMessage
        )
    }

    private func handleChipTap(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        selectedBySeason[season] = episode.code
        switch mode {
        case .mark:
            inlineDate = nil
            toggleWatch(episode, season: season)
        case .upTo:
            inlineDate = nil
            if season == 0 {
                // Specials sit outside "Up to here" (web `useSeasonSection.ts`): tap toggles.
                toggleWatch(episode, season: season)
            } else {
                let target = UpToTarget(ref: Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber))
                if asSheet {
                    navUpToTarget = target
                } else {
                    inlineUpToTarget = target
                }
            }
        case .date:
            withAnimation(.snappy(duration: 0.25)) {
                let target = InlineDateTarget.episode(season: season, code: episode.code)
                inlineDate = inlineDate == target ? nil : target
            }
        }
    }

    private func toggleWatch(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        let ref = Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber)
        if episode.isWatched {
            beforeAskTarget = nil
            let priorWhen = episode.previousWhen ?? .now
            runBusyCodes(
                [episode.code],
                command: .unmarkEpisodes([ref]),
                toastMessage: "Unmarked \(episode.code)",
                undo: .markEpisodes([.init(ref: ref, when: priorWhen)]),
                failureMessage: MarkingCopy.errorMessage
            )
        } else {
            let wasSkipped = episode.mark == .skipped
            if !wasSkipped,
               let currentHistory = history,
               !currentHistory.neverAskBefore,
               !currentHistory.openEpisodes(before: ref).isEmpty {
                beforeAskTarget = ref
            }
            var undoCmds: [SeriesMarkCommand] = [.unmarkEpisodes([ref])]
            if wasSkipped {
                undoCmds.append(.prefs(.init(skip: [episode.code])))
            }
            runBusyCodes(
                [episode.code],
                commands: [.markEpisodes([.init(ref: ref, when: .now)])],
                toastMessage: "Marked \(episode.code) watched",
                undo: undoCmds,
                failureMessage: MarkingCopy.errorMessage
            )
        }
    }

    private func applyEpisodeDate(_ episode: SeriesHistory.EpisodeItem, season: Int, when: MarkWhen) {
        let ref = Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber)
        let undoCmds: [SeriesMarkCommand] = if let previous = episode.previousWhen {
            [.markEpisodes([.init(ref: ref, when: previous)])]
        } else if episode.mark == .skipped {
            [.unmarkEpisodes([ref]), .prefs(.init(skip: [episode.code]))]
        } else {
            [.unmarkEpisodes([ref])]
        }
        runBusyCodes(
            [episode.code],
            commands: [.markEpisodes([.init(ref: ref, when: when)])],
            toastMessage: "Updated watch date for \(episode.code)",
            undo: undoCmds,
            failureMessage: MarkingCopy.errorMessage
        )
    }

    private func toggleSkip(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        let wasSkipped = episode.mark == .skipped
        let wasWatched = episode.isWatched
        if wasSkipped {
            runBusyCodes(
                [episode.code],
                command: .prefs(.init(unskip: [episode.code])),
                toastMessage: MarkingCopy.unskippedMessage(episode.code),
                undo: .prefs(.init(skip: [episode.code])),
                failureMessage: MarkingCopy.errorMessage
            )
        } else if let priorWhen = episode.previousWhen, wasWatched {
            let parsedRef = Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber)
            runBusyCodes(
                [episode.code],
                commands: [.unmarkEpisodes([parsedRef]), .prefs(.init(skip: [episode.code]))],
                toastMessage: MarkingCopy.skippedMessage(episode.code),
                undo: [.prefs(.init(unskip: [episode.code])), .markEpisodes([.init(ref: parsedRef, when: priorWhen)])],
                failureMessage: MarkingCopy.errorMessage
            )
        } else {
            runBusyCodes(
                [episode.code],
                command: .prefs(.init(skip: [episode.code])),
                toastMessage: MarkingCopy.skippedMessage(episode.code),
                undo: .prefs(.init(unskip: [episode.code])),
                failureMessage: MarkingCopy.errorMessage
            )
        }
    }

    private func whenLabel(_ when: MarkWhen) -> String {
        switch when {
        case .now: "Just now"
        case .unknown: "Don’t remember"
        case .release: "Release dates"
        case let .date(ms): RelativeDate.when(Date(timeIntervalSince1970: Double(ms) / 1000), now: .now, capital: true)
        }
    }

    private func runMarkScope(season: Int?, when: ScopeMarkWhen) {
        let what = season.map { "Season \($0)" } ?? MarkingCopy.wholeShow
        let whenText = switch when {
        case .now: "Just now"
        case .unknown: "Don’t remember"
        case let .date(ms): RelativeDate.when(Date(timeIntervalSince1970: Double(ms) / 1000), now: .now, capital: true)
        }
        let openRefs = history?.openEpisodes(inSeason: season) ?? []
        let undo: [SeriesMarkCommand] = openRefs.isEmpty ? [] : [.unmarkEpisodes(openRefs)]
        runScopeMutation(
            command: .markScope(seasonNumber: season, when: when),
            toastMessage: MarkingCopy.markedMessage(what: what, when: whenText),
            undo: undo,
            failureMessage: MarkingCopy.errorMessage
        )
    }

    private func runUnmarkScope(season: Int?) {
        let what = season.map { "Season \($0)" } ?? MarkingCopy.wholeShow
        let targetSeasons = if let season {
            history?.seasons.filter { $0.seasonNumber == season } ?? []
        } else {
            history?.seasons ?? []
        }
        let watchedRefs = targetSeasons.flatMap { group in
            group.episodes
                .filter(\.isWatched)
                .map { Episode.Ref(seasonNumber: group.seasonNumber, episodeNumber: $0.episodeNumber) }
        }
        let restore = history?.restoreItems(for: watchedRefs) ?? []
        let undo: [SeriesMarkCommand] = restore.isEmpty
            ? []
            : [.markEpisodes(restore)]
        runScopeMutation(
            command: .unmarkScope(seasonNumber: season),
            toastMessage: MarkingCopy.unmarkedMessage(what),
            undo: undo,
            failureMessage: MarkingCopy.errorMessage
        )
    }

    private func loadHistory(force: Bool = false) async {
        failed = false
        do {
            _ = try await page.loadHistory(force: force)
        } catch {
            failed = page.history == nil
        }
    }
}

private struct WatchHistorySheetPresentation: ViewModifier {
    let asSheet: Bool
    @Binding var detent: PresentationDetent

    func body(content: Content) -> some View {
        if asSheet {
            content
                .presentationDetents([.medium, .large], selection: $detent)
                .presentationDragIndicator(.visible)
                .duoSheetPlacement()
        } else {
            content
        }
    }
}
