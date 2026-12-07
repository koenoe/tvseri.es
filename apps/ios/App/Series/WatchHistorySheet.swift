import Core
import SwiftUI

/// Native Watch History editor (`DESIGN.md:332`, web `HistorySheet.tsx`):
/// `.fullScreenCover` on the series' dark ground, with segmented modes
/// (`Watch`, `Date`, `Skip`), per-season sections with quick season toggles,
/// and 44 pt episode chips.
struct WatchHistorySheet: View {
    enum Mode: String, CaseIterable, Identifiable {
        case watch = "Watch"
        case date = "Date"
        case skip = "Skip"

        var id: Self { self }

        var hint: String {
            switch self {
            case .watch: "Tap an episode to mark watched or unmark."
            case .date: "Tap an episode to set or change when you watched it."
            case .skip: "Tap an episode to skip or unskip it."
            }
        }
    }

    let page: SeriesPage
    let series: Series
    var initialSeason: Int? = nil
    let toast: ToastCenter
    let onClose: () -> Void

    @State private var mode: Mode = .watch
    @State private var history: SeriesHistory?
    @State private var failed = false
    @State private var confirmUnmarkAll = false
    @State private var confirmMarkAll = false
    @State private var dateTarget: SeriesHistory.EpisodeItem?
    @State private var dateTargetSeason: Int = 1
    @State private var pickingCustomDate = false
    @State private var customDate = Date.now
    @State private var busyCodes: Set<String> = []
    @State private var hapticTick = 0

    var body: some View {
        let ground = Color(ink: series.art.backdropColor).mix(with: .black, by: 0.35, in: .device)
        NavigationStack {
            Group {
                if let history {
                    editorBody(history)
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
            .background(ground.ignoresSafeArea())
            .navigationTitle(navTitle)
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
                if let history, history.airedCount > 0 {
                    ToolbarItem(placement: .primaryAction) {
                        let allWatched = history.watchedCount >= history.airedCount
                        Button(allWatched ? "Unmark all" : "Mark all") {
                            if allWatched {
                                confirmUnmarkAll = true
                            } else {
                                confirmMarkAll = true
                            }
                        }
                        .disabled(page.marking)
                    }
                }
            }
        }
        .preferredColorScheme(.dark)
        .sensoryFeedback(.selection, trigger: hapticTick)
        .task { await loadHistory() }
        .confirmationDialog(
            "Mark all aired episodes of \(series.title) watched?",
            isPresented: $confirmMarkAll,
            titleVisibility: .visible
        ) {
            Button("Just now") { runMarkScope(season: nil, when: .now) }
            Button("I don't remember") { runMarkScope(season: nil, when: .unknown) }
            Button("Cancel", role: .cancel) {}
        }
        .confirmationDialog(
            "Unmark all watched episodes of \(series.title)?",
            isPresented: $confirmUnmarkAll,
            titleVisibility: .visible
        ) {
            Button("Unmark all episodes", role: .destructive) {
                runUnmarkScope(season: nil)
            }
            Button("Cancel", role: .cancel) {}
        }
        .confirmationDialog(
            dateTarget.map { "\($0.code) · \($0.title)" } ?? "Set watch date",
            isPresented: Binding(
                get: { dateTarget != nil && !pickingCustomDate },
                set: { if !$0 && !pickingCustomDate { dateTarget = nil } }
            ),
            titleVisibility: .visible
        ) {
            Button("Just now") {
                if let ep = dateTarget { applyDate(ep, season: dateTargetSeason, when: .now) }
            }
            if let ep = dateTarget, !ep.airDate.isEmpty {
                Button("On air date (\(ep.airDateText))") {
                    applyDate(ep, season: dateTargetSeason, when: .localRelease())
                }
            }
            Button("I don't remember") {
                if let ep = dateTarget { applyDate(ep, season: dateTargetSeason, when: .unknown) }
            }
            Button("Pick a date…") {
                if let ep = dateTarget, let ms = ep.watchedAt {
                    customDate = Date(timeIntervalSince1970: Double(ms) / 1000)
                } else {
                    customDate = Date.now
                }
                pickingCustomDate = true
            }
            if dateTarget?.isWatched == true {
                Button("Unmark episode", role: .destructive) {
                    if let ep = dateTarget {
                        dateTarget = nil
                        toggleWatch(ep, season: dateTargetSeason)
                    }
                }
            }
            Button("Cancel", role: .cancel) { dateTarget = nil }
        }
        .sheet(isPresented: $pickingCustomDate, onDismiss: { dateTarget = nil }) {
            NavigationStack {
                DatePicker(
                    "Watched date",
                    selection: $customDate,
                    in: ...Date.now,
                    displayedComponents: [.date]
                )
                .datePickerStyle(.graphical)
                .padding()
                .navigationTitle(dateTarget?.code ?? "Pick a date")
                .toolbarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel") {
                            pickingCustomDate = false
                            dateTarget = nil
                        }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Save") {
                            let target = dateTarget
                            let seasonNum = dateTargetSeason
                            pickingCustomDate = false
                            dateTarget = nil
                            if let target {
                                let ms = Int64(customDate.timeIntervalSince1970 * 1000)
                                applyDate(target, season: seasonNum, when: .date(ms))
                            }
                        }
                    }
                }
            }
            .presentationDetents([.medium])
        }
    }

    private var navTitle: String {
        if let history {
            return "\(series.title) · \(history.watchedCount) of \(history.airedCount)"
        }
        return series.title
    }

    private func editorBody(_ history: SeriesHistory) -> some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s20) {
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        Picker("Edit mode", selection: $mode) {
                            ForEach(Mode.allCases) { item in
                                Text(item.rawValue).tag(item)
                            }
                        }
                        .pickerStyle(.segmented)

                        Text(mode.hint)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))

                        legend
                    }

                    ForEach(history.seasons) { season in
                        seasonBlock(season)
                            .id(season.seasonNumber)
                    }

                    if history.neverAskBefore {
                        HStack(spacing: Spacing.s8) {
                            Text("Not asking about earlier episodes of \(series.title)")
                                .kitFont(.caption)
                                .foregroundStyle(.white.opacity(0.6))
                            Spacer(minLength: 0)
                            Button("Ask again") {
                                Task {
                                    _ = try? await page.apply(.prefs(.init(neverAskBefore: false)))
                                    await loadHistory()
                                    toast.show("Will ask about earlier episodes again")
                                }
                            }
                            .kitFont(.caption, weight: .semibold)
                            .foregroundStyle(.white)
                        }
                        .padding(Spacing.s16)
                        .background(.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 14))
                    }
                }
                .padding(.horizontal, Spacing.page)
                .padding(.top, Spacing.s12)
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

    private var legend: some View {
        HStack(spacing: Spacing.s16) {
            legendDot(color: .cyan, label: "Watched")
            legendDot(color: .white.opacity(0.45), label: "Skipped")
            legendDot(color: .white.opacity(0.18), label: "Unwatched")
        }
        .padding(.top, Spacing.s4)
    }

    private func legendDot(color: Color, label: String) -> some View {
        HStack(spacing: Spacing.s6) {
            Circle()
                .fill(color)
                .frame(width: 8, height: 8)
            Text(label)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
    }

    private func seasonBlock(_ season: SeriesHistory.SeasonGroup) -> some View {
        let columns = [GridItem(.adaptive(minimum: 48), spacing: Spacing.s8)]
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack {
                VStack(alignment: .leading, spacing: Spacing.s2) {
                    Text(season.name)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                    Text(verbatim: "\(season.watchedCount) of \(season.airedCount) watched" + (season.skippedCount > 0 ? " · \(season.skippedCount) skipped" : ""))
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }
                Spacer(minLength: Spacing.s8)
                if season.airedCount > 0 {
                    Button {
                        if season.allAiredWatched {
                            runUnmarkScope(season: season.seasonNumber)
                        } else {
                            runMarkScope(season: season.seasonNumber, when: .now)
                        }
                    } label: {
                        Text(season.allAiredWatched ? "Unmark season" : "Mark season")
                            .kitFont(.caption, weight: .medium)
                            .foregroundStyle(.white.opacity(0.85))
                            .padding(.horizontal, Spacing.s12)
                            .frame(height: 32)
                            .background(.white.opacity(0.08), in: .capsule)
                            .overlay {
                                Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 1)
                            }
                    }
                    .buttonStyle(.plain)
                    .disabled(page.marking)
                }
            }

            LazyVGrid(columns: columns, spacing: Spacing.s12) {
                ForEach(season.episodes) { episode in
                    episodeChip(episode, season: season.seasonNumber)
                }
            }
        }
        .padding(Spacing.s16)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
        .overlay {
            RoundedRectangle(cornerRadius: 16)
                .strokeBorder(.white.opacity(0.08), lineWidth: 0.5)
                .allowsHitTesting(false)
        }
    }

    private func episodeChip(_ episode: SeriesHistory.EpisodeItem, season: Int) -> some View {
        let busy = busyCodes.contains(episode.code)
        let shape = RoundedRectangle(cornerRadius: 12)
        return Button {
            handleTap(episode, season: season)
        } label: {
            ZStack {
                if busy {
                    ProgressView()
                        .controlSize(.mini)
                        .tint(.white)
                } else {
                    VStack(spacing: 1) {
                        Text(verbatim: "\(episode.episodeNumber)")
                            .kitFont(.bodySm, weight: episode.isWatched ? .semibold : .medium)
                            .monospacedDigit()
                            .foregroundStyle(chipTextColor(episode))
                        if episode.dateUnknown {
                            Circle()
                                .fill(.white.opacity(0.55))
                                .frame(width: 4, height: 4)
                        } else if episode.mark == .skipped {
                            Image(systemName: "forward.fill")
                                .font(.system(size: 7))
                                .foregroundStyle(.white.opacity(0.55))
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 44)
            .background(chipFill(episode), in: shape)
            .overlay {
                if episode.mark == .skipped {
                    shape.strokeBorder(.white.opacity(0.32), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                } else {
                    shape.strokeBorder(chipBorder(episode), lineWidth: episode.isWatched ? 1.5 : 1)
                }
            }
        }
        .buttonStyle(.plain)
        .disabled(!episode.isAired || busy)
        .accessibilityLabel("\(episode.code) \(episode.title), \(episodeStatusLabel(episode))")
    }

    private func episodeStatusLabel(_ episode: SeriesHistory.EpisodeItem) -> String {
        if !episode.isAired { return "not aired yet" }
        if episode.isWatched { return "watched" }
        if episode.mark == .skipped { return "skipped" }
        return "unwatched"
    }

    private func chipFill(_ episode: SeriesHistory.EpisodeItem) -> Color {
        if !episode.isAired { return .white.opacity(0.03) }
        if episode.isWatched { return .cyan.opacity(0.24) }
        if episode.mark == .skipped { return .white.opacity(0.1) }
        return .white.opacity(0.06)
    }

    private func chipBorder(_ episode: SeriesHistory.EpisodeItem) -> Color {
        if !episode.isAired { return .white.opacity(0.06) }
        if episode.isWatched { return .cyan.opacity(0.85) }
        return .white.opacity(0.16)
    }

    private func chipTextColor(_ episode: SeriesHistory.EpisodeItem) -> Color {
        if !episode.isAired { return .white.opacity(0.25) }
        if episode.mark == .skipped { return .white.opacity(0.6) }
        return .white
    }

    private func handleTap(_ episode: SeriesHistory.EpisodeItem, season: Int) {
        switch mode {
        case .watch:
            toggleWatch(episode, season: season)
        case .date:
            dateTargetSeason = season
            dateTarget = episode
        case .skip:
            toggleSkip(episode)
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

    private func applyDate(_ episode: SeriesHistory.EpisodeItem, season: Int, when: MarkWhen) {
        dateTarget = nil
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
        hapticTick += 1
        Task {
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
        hapticTick += 1
        Task {
            do {
                _ = try await page.apply(.unmarkScope(seasonNumber: season))
                history = try await page.loadHistory(force: true)
                toast.show(season.map { "Unmarked Season \($0)" } ?? "Unmarked all episodes")
            } catch {
                toast.show("Couldn't unmark episodes")
            }
        }
    }

    private func loadHistory() async {
        failed = false
        do {
            history = try await page.loadHistory()
        } catch {
            failed = history == nil
        }
    }
}
