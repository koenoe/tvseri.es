import Core
import SwiftUI

/// Native Watch History editor matching web's `HistorySheet.tsx`:
/// - Dark tinted series ground (`color-mix(75% page, black)`)
/// - Pinned `Watch history` bar + live `ProgressSubheader`
/// - Show row (`{title} · {watched} of {aired}`, Date button, `Mark all watched` / `Unmark all`)
/// - Web's 3-mode dark capsule (`Tap marks` / `Up to here` / `Tap sets a date`) + `? Legend`
/// - `bg-white/4` `rounded-16` season cards with web `MarkChip`s (`E01`, `E02`…),
///   calendar + `Mark season` toggle, and inline `DetailLine` on tap
struct WatchHistorySheet: View {
    enum Mode: String, CaseIterable, Identifiable {
        case mark
        case upTo
        case date

        var id: Self { self }

        var label: String {
            switch self {
            case .mark: "Tap marks"
            case .upTo: "Up to here"
            case .date: "Tap sets a date"
            }
        }

        var hint: String {
            switch self {
            case .mark: "Tap toggles watched · tap again to view details, date or skip"
            case .upTo: "Tap picks the last episode you saw and marks everything before it"
            case .date: "Tap an episode to pick when you watched it"
            }
        }
    }

    private enum DateScope {
        case episode(SeriesHistory.EpisodeItem, season: Int)
        case season(SeriesHistory.SeasonGroup)
        case all
    }

    private struct UpToTarget: Identifiable {
        let id = UUID()
        let ref: Episode.Ref
    }

    let page: SeriesPage
    let series: Series
    var initialSeason: Int? = nil
    let toast: ToastCenter
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @State private var mode: Mode = .mark
    @State private var showLegend = false
    @State private var history: SeriesHistory?
    @State private var failed = false
    @State private var busyCodes: Set<String> = []
    @State private var busyScope = false
    @State private var selectedBySeason: [Int: String] = [:]
    @State private var dateScope: DateScope?
    @State private var pickingCustomDate = false
    @State private var customDate = Date.now
    @State private var upToTarget: UpToTarget?
    @State private var hapticTick = 0

    var body: some View {
        let ground = Color(ink: series.art.backdropColor).mix(with: .black, by: 0.25, in: .device)
        NavigationStack {
            VStack(spacing: 0) {
                if let progress = page.me?.progress {
                    progressSubheader(progress)
                }

                Group {
                    if let history {
                        editorBody(history, ground: ground)
                    } else if failed {
                        RetryLine(message: .episodeUnavailable) {
                            Task { await loadHistory() }
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else {
                        ProgressView()
                            .tint(.white)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                }
            }
            .background(ground.ignoresSafeArea())
            .navigationTitle("Watch history")
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .preferredColorScheme(.dark)
        .sensoryFeedback(.selection, trigger: hapticTick)
        .task { await loadHistory() }
        .sheet(item: $upToTarget) { target in
            UpToSheet(
                page: page,
                series: series,
                initialTarget: target.ref,
                toast: toast
            ) {
                upToTarget = nil
                Task { await loadHistory(force: true) }
            }
        }
        .confirmationDialog(
            dateDialogTitle,
            isPresented: Binding(
                get: { dateScope != nil && !pickingCustomDate },
                set: { if !$0 && !pickingCustomDate { dateScope = nil } }
            ),
            titleVisibility: .visible
        ) {
            dateDialogActions
        }
        .sheet(isPresented: $pickingCustomDate, onDismiss: { dateScope = nil }) {
            customDateSheet
        }
    }

    // MARK: - Pinned progress subheader

    private func progressSubheader(_ progress: SeriesMe.Progress) -> some View {
        VStack(spacing: 0) {
            ProgressLineLayout {
                MemberProgressTrack(progress: progress)
                MemberProgressCaption(progress: progress, showChevron: false)
            }
            .frame(maxWidth: kitWide ? 640 : .infinity, alignment: .leading)
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s8)
            .padding(.bottom, Spacing.s12)

            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 0.5)
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: - Main body

    private func editorBody(_ history: SeriesHistory, ground: Color) -> some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s12 : Spacing.s24) {
                    sheetTop(history, ground: ground)

                    ForEach(history.seasons) { season in
                        seasonCard(season, ground: ground)
                            .id(season.seasonNumber)
                    }

                    if history.neverAskBefore {
                        neverAskNote
                    }
                }
                .frame(maxWidth: kitWide ? 640 : .infinity, alignment: .leading)
                .frame(maxWidth: .infinity)
                .padding(.horizontal, Spacing.page)
                .padding(.top, pose == .closed ? Spacing.s12 : Spacing.s16)
                .padding(.bottom, Spacing.s48)
            }
            .scrollIndicators(.hidden)
            .onAppear {
                if let initialSeason {
                    proxy.scrollTo(initialSeason, anchor: .top)
                }
            }
        }
    }

    // MARK: - SheetTop (Show row + 3-mode pill + Legend)

    private func sheetTop(_ history: SeriesHistory, ground: Color) -> some View {
        let allComplete = history.airedCount > 0 && history.watchedCount >= history.airedCount
        let nothingOpen = history.airedCount == 0 || history.watchedCount >= history.airedCount

        return VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s12 : Spacing.s16) {
            // Show row (`ShowRow` in SheetTop.tsx)
            HStack(spacing: Spacing.s8) {
                HStack(spacing: Spacing.s4) {
                    Text(series.title)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Text(verbatim: "· \(history.watchedCount) of \(history.airedCount)")
                        .kitFont(.bodySm)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
                Spacer(minLength: Spacing.s4)
                SheetDateButton(
                    label: "When did you watch \(series.title)?",
                    disabled: nothingOpen || busyScope
                ) {
                    dateScope = .all
                }
                SheetToggleButton(
                    title: allComplete ? "Unmark all" : (pose == .closed ? "Mark all" : "Mark all watched"),
                    pressed: allComplete,
                    size: pose == .closed ? .sm : .md,
                    disabled: history.airedCount == 0 || busyScope
                ) {
                    if allComplete {
                        runUnmarkScope(season: nil)
                    } else {
                        runMarkScope(season: nil, when: .now)
                    }
                }
            }
            .padding(.horizontal, Spacing.s16)
            .padding(.vertical, Spacing.s12)
            .background(.white.opacity(0.035), in: RoundedRectangle(cornerRadius: 14))

            // 3-mode dark segmented pill (`SheetTop.tsx`)
            HStack(spacing: Spacing.s8) {
                HStack(spacing: Spacing.s4) {
                    ForEach(Mode.allCases) { item in
                        let selected = mode == item
                        Button {
                            withAnimation(.snappy(duration: 0.2)) { mode = item }
                        } label: {
                            Text(item.label)
                                .kitFont(pose == .closed ? .caption : .bodySm, weight: .medium)
                                .foregroundStyle(selected ? .white : .white.opacity(0.6))
                                .lineLimit(1)
                                .padding(.horizontal, pose == .closed ? 10 : 14)
                                .frame(height: pose == .closed ? 30 : 32)
                                .background(selected ? .white.opacity(0.15) : .clear, in: .capsule)
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(selected ? .isSelected : [])
                    }
                }
                .padding(Spacing.s4)
                .background(.black.opacity(0.25), in: .capsule)

                if pose != .closed {
                    Spacer(minLength: 0)
                    legendToggleButton
                }
            }

            // Hint line (plus Legend button on narrow phone)
            HStack(alignment: .center, spacing: Spacing.s8) {
                Text(mode.hint)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(maxWidth: .infinity, alignment: .leading)
                if pose == .closed {
                    legendToggleButton
                }
            }

            if showLegend {
                legendBox(ground: ground)
                    .transition(.opacity.combined(with: .scale(scale: 0.98, anchor: .top)))
            }
        }
    }

    private var legendToggleButton: some View {
        Button {
            withAnimation(.snappy(duration: 0.22)) { showLegend.toggle() }
        } label: {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(systemName: "questionmark.circle", size: 13, textStyle: .caption)
                    .accessibilityHidden(true)
                Text("Legend")
                    .kitFont(pose == .closed ? .caption : .bodySm, weight: .medium)
            }
            .foregroundStyle(showLegend ? .white : .white.opacity(0.7))
            .padding(.horizontal, Spacing.s8 + Spacing.s2)
            .frame(height: 30)
            .background(showLegend ? .white.opacity(0.08) : .clear, in: RoundedRectangle(cornerRadius: 8))
        }
        .buttonStyle(.plain)
    }

    /// Web's 5-state Legend (`Legend.tsx`) rendered with real `MarkChip` samples.
    private func legendBox(ground: Color) -> some View {
        let items: [(code: String, state: MarkChip.State, label: String)] = [
            ("E04", .open, "Not watched"),
            ("E01", .watched, "Watched"),
            ("E03", .undated, "Watched · don't remember when"),
            ("E05", .next, "Next up"),
            ("E06", .skipped, "Skipped"),
        ]
        let columns = pose == .closed
            ? [GridItem(.flexible(), alignment: .leading)]
            : [GridItem(.flexible(), alignment: .leading), GridItem(.flexible(), alignment: .leading)]

        return LazyVGrid(columns: columns, alignment: .leading, spacing: 10) {
            ForEach(items, id: \.code) { item in
                HStack(spacing: Spacing.s8) {
                    MarkChip(label: item.code, state: item.state, groundColor: ground, compact: true)
                        .frame(width: 56)
                    Text(item.label)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12 + Spacing.s2)
        .background(.black.opacity(0.2), in: RoundedRectangle(cornerRadius: 14))
    }

    // MARK: - Season card (`SeasonSection.tsx`)

    private func seasonCard(_ season: SeriesHistory.SeasonGroup, ground: Color) -> some View {
        let columns = [GridItem(.adaptive(minimum: pose == .closed ? 58 : 64), spacing: pose == .closed ? 6 : 8)]
        let nextUp = page.me?.nextUp
        let selectedCode = selectedBySeason[season.seasonNumber]
        let selectedEpisode = selectedCode.flatMap { code in
            season.episodes.first { $0.code == code }
        }

        return VStack(alignment: .leading, spacing: Spacing.s12 + Spacing.s2) {
            HStack(spacing: Spacing.s8) {
                Text(season.name)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                Text(verbatim: "\(season.watchedCount) of \(season.airedCount)")
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                Spacer(minLength: Spacing.s4)
                SheetDateButton(
                    label: "When did you watch \(season.name)?",
                    disabled: season.airedCount == 0 || busyScope
                ) {
                    dateScope = .season(season)
                }
                SheetToggleButton(
                    title: season.allAiredWatched
                        ? (pose == .closed ? "Unmark" : "Unmark season")
                        : (pose == .closed ? "Season" : "Mark season"),
                    pressed: season.allAiredWatched,
                    size: .sm,
                    disabled: season.airedCount == 0 || busyScope
                ) {
                    if season.allAiredWatched {
                        runUnmarkScope(season: season.seasonNumber)
                    } else {
                        runMarkScope(season: season.seasonNumber, when: .now)
                    }
                }
            }

            LazyVGrid(columns: columns, spacing: pose == .closed ? 6 : 8) {
                ForEach(season.episodes) { episode in
                    let isNext = nextUp?.seasonNumber == season.seasonNumber && nextUp?.episodeNumber == episode.episodeNumber
                    let chipState = MarkChip.State.from(episode, isNextUp: isNext)
                    let busy = busyCodes.contains(episode.code)
                    Button {
                        handleChipTap(episode, season: season.seasonNumber)
                    } label: {
                        MarkChip(
                            label: MarkChip.episodeLabel(episode.episodeNumber),
                            state: chipState,
                            groundColor: ground,
                            busy: busy
                        )
                    }
                    .buttonStyle(.plain)
                    .disabled(!episode.isAired || busy)
                    .accessibilityLabel("\(episode.code) \(episode.title), \(accessibilityStatus(episode, isNext: isNext))")
                }
            }

            if let selectedEpisode {
                detailLine(selectedEpisode, season: season.seasonNumber)
                    .transition(.opacity)
            }
        }
        .padding(.horizontal, pose == .closed ? 14 : Spacing.s20)
        .padding(.top, pose == .closed ? 14 : Spacing.s24)
        .padding(.bottom, pose == .closed ? 14 : Spacing.s20)
        .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 16))
    }

    /// Inline `DetailLine.tsx` (`bg-black/20`, `rounded-14`): shows the last
    /// tapped episode's code + title, watch status, Change/Add date, and Skip.
    private func detailLine(_ episode: SeriesHistory.EpisodeItem, season: Int) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: Spacing.s8) {
                Text(verbatim: episode.title.isEmpty ? episode.code : "\(episode.code) · \(episode.title)")
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Spacer(minLength: 0)
            }
            HStack(spacing: Spacing.s12) {
                Text(detailStatus(episode))
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                Spacer(minLength: Spacing.s8)
                if episode.isAired {
                    Button(episode.isWatched ? "Change date" : "Add a date") {
                        dateScope = .episode(episode, season: season)
                    }
                    .kitFont(.caption, weight: .medium)
                    .underline()
                    .foregroundStyle(.white.opacity(0.85))
                    .buttonStyle(.plain)

                    Button(episode.mark == .skipped ? "Unskip" : "Skip") {
                        toggleSkip(episode)
                    }
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white.opacity(0.65))
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12 + Spacing.s2)
        .background(.black.opacity(0.2), in: RoundedRectangle(cornerRadius: 14))
    }

    private var neverAskNote: some View {
        HStack(spacing: Spacing.s8) {
            Text("Not asking about earlier episodes of \(series.title)")
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
            Spacer(minLength: 0)
            Button("Ask again") {
                Task {
                    _ = try? await page.apply(.prefs(.init(neverAskBefore: false)))
                    await loadHistory(force: true)
                    toast.show("Will ask about earlier episodes again")
                }
            }
            .kitFont(.caption, weight: .medium)
            .underline()
            .foregroundStyle(.white.opacity(0.85))
            .buttonStyle(.plain)
        }
        .padding(.horizontal, Spacing.s20)
        .padding(.vertical, Spacing.s12 + Spacing.s2)
        .background(.white.opacity(0.025), in: RoundedRectangle(cornerRadius: 18))
    }

    // MARK: - Date picker dialogs

    private var dateDialogTitle: String {
        switch dateScope {
        case let .episode(ep, _):
            ep.title.isEmpty ? ep.code : "\(ep.code) · \(ep.title)"
        case let .season(season):
            "When did you watch \(season.name)?"
        case .all:
            "When did you watch \(series.title)?"
        case nil:
            "Set watch date"
        }
    }

    @ViewBuilder
    private var dateDialogActions: some View {
        switch dateScope {
        case let .episode(ep, season):
            Button("Just now") { applyEpisodeDate(ep, season: season, when: .now) }
            if !ep.airDate.isEmpty {
                Button("On air date (\(ep.airDateText))") {
                    applyEpisodeDate(ep, season: season, when: .localRelease())
                }
            }
            Button("I don't remember") { applyEpisodeDate(ep, season: season, when: .unknown) }
            Button("Pick a date…") {
                if let ms = ep.watchedAt {
                    customDate = Date(timeIntervalSince1970: Double(ms) / 1000)
                } else {
                    customDate = Date.now
                }
                pickingCustomDate = true
            }
            Button(ep.mark == .skipped ? "Unskip episode" : "Skip episode") {
                dateScope = nil
                toggleSkip(ep)
            }
            if ep.isWatched {
                Button("Unmark episode", role: .destructive) {
                    dateScope = nil
                    toggleWatch(ep, season: season)
                }
            }
            Button("Cancel", role: .cancel) { dateScope = nil }

        case let .season(season):
            Button("Just now") {
                dateScope = nil
                runMarkScope(season: season.seasonNumber, when: .now)
            }
            Button("I don't remember") {
                dateScope = nil
                runMarkScope(season: season.seasonNumber, when: .unknown)
            }
            Button("Pick a date…") {
                customDate = Date.now
                pickingCustomDate = true
            }
            Button("Cancel", role: .cancel) { dateScope = nil }

        case .all:
            Button("Just now") {
                dateScope = nil
                runMarkScope(season: nil, when: .now)
            }
            Button("I don't remember") {
                dateScope = nil
                runMarkScope(season: nil, when: .unknown)
            }
            Button("Pick a date…") {
                customDate = Date.now
                pickingCustomDate = true
            }
            Button("Cancel", role: .cancel) { dateScope = nil }

        case nil:
            EmptyView()
        }
    }

    private var customDateSheet: some View {
        NavigationStack {
            DatePicker(
                "Watched date",
                selection: $customDate,
                in: ...Date.now,
                displayedComponents: [.date]
            )
            .datePickerStyle(.graphical)
            .padding()
            .navigationTitle(dateDialogTitle)
            .toolbarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        pickingCustomDate = false
                        dateScope = nil
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        let scope = dateScope
                        let ms = Int64(customDate.timeIntervalSince1970 * 1000)
                        pickingCustomDate = false
                        dateScope = nil
                        switch scope {
                        case let .episode(ep, season):
                            applyEpisodeDate(ep, season: season, when: .date(ms))
                        case let .season(season):
                            runMarkScope(season: season.seasonNumber, when: .date(ms))
                        case .all:
                            runMarkScope(season: nil, when: .date(ms))
                        case nil:
                            break
                        }
                    }
                }
            }
        }
        .presentationDetents([.medium])
    }

    // MARK: - Actions

    private func handleChipTap(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        selectedBySeason[season] = episode.code
        switch mode {
        case .mark:
            toggleWatch(episode, season: season)
        case .upTo:
            upToTarget = UpToTarget(ref: Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber))
        case .date:
            dateScope = .episode(episode, season: season)
        }
    }

    private func toggleWatch(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        let ref = Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber)
        busyCodes.insert(episode.code)
        hapticTick += 1
        Task {
            defer { busyCodes.remove(episode.code) }
            do {
                if episode.isWatched {
                    _ = try await page.apply(.unmarkEpisodes([ref]))
                } else {
                    _ = try await page.apply(.markEpisodes([.init(ref: ref, when: .now)]))
                }
                history = try await page.loadHistory(force: true)
            } catch {
                toast.show("Couldn't save watch change")
            }
        }
    }

    private func applyEpisodeDate(_ episode: SeriesHistory.EpisodeItem, season: Int, when: MarkWhen) {
        dateScope = nil
        let ref = Episode.Ref(seasonNumber: season, episodeNumber: episode.episodeNumber)
        busyCodes.insert(episode.code)
        hapticTick += 1
        Task {
            defer { busyCodes.remove(episode.code) }
            do {
                _ = try await page.apply(.markEpisodes([.init(ref: ref, when: when)]))
                history = try await page.loadHistory(force: true)
                toast.show("Updated watch date for \(episode.code)")
            } catch {
                toast.show("Couldn't save watch date")
            }
        }
    }

    private func toggleSkip(_ episode: SeriesHistory.EpisodeItem) {
        busyCodes.insert(episode.code)
        hapticTick += 1
        Task {
            defer { busyCodes.remove(episode.code) }
            do {
                if episode.mark == .skipped {
                    _ = try await page.apply(.prefs(.init(unskip: [episode.code])))
                } else {
                    _ = try await page.apply(.prefs(.init(skip: [episode.code])))
                }
                history = try await page.loadHistory(force: true)
            } catch {
                toast.show("Couldn't save skip change")
            }
        }
    }

    private func runMarkScope(season: Int?, when: ScopeMarkWhen) {
        busyScope = true
        hapticTick += 1
        Task {
            defer { busyScope = false }
            do {
                _ = try await page.apply(.markScope(seasonNumber: season, when: when))
                history = try await page.loadHistory(force: true)
                toast.show(season.map { "Marked Season \($0) watched" } ?? "Marked all episodes watched")
            } catch {
                toast.show("Couldn't mark episodes")
            }
        }
    }

    private func runUnmarkScope(season: Int?) {
        busyScope = true
        hapticTick += 1
        Task {
            defer { busyScope = false }
            do {
                _ = try await page.apply(.unmarkScope(seasonNumber: season))
                history = try await page.loadHistory(force: true)
                toast.show(season.map { "Unmarked Season \($0)" } ?? "Unmarked all episodes")
            } catch {
                toast.show("Couldn't unmark episodes")
            }
        }
    }

    private func loadHistory(force: Bool = false) async {
        failed = false
        do {
            history = try await page.loadHistory(force: force)
        } catch {
            failed = history == nil
        }
    }

    private func detailStatus(_ episode: SeriesHistory.EpisodeItem) -> String {
        if !episode.isAired {
            return episode.airDateText.isEmpty ? "Not aired yet" : "Airs \(episode.airDateText)"
        }
        if episode.mark == .skipped { return "Skipped" }
        if episode.isWatched {
            if episode.dateUnknown || episode.watchedAt == nil {
                return "Watched · don't remember when"
            }
            if let ms = episode.watchedAt {
                let when = RelativeDate.when(Date(timeIntervalSince1970: Double(ms) / 1000), now: .now, capital: false)
                return "Watched \(when)"
            }
        }
        return "Not watched"
    }

    private func accessibilityStatus(_ episode: SeriesHistory.EpisodeItem, isNext: Bool) -> String {
        if !episode.isAired { return "not aired yet" }
        if episode.mark == .skipped { return "skipped" }
        if episode.isWatched { return episode.dateUnknown ? "watched, date unknown" : "watched" }
        return isNext ? "next up" : "not watched"
    }
}
