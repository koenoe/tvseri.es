import Core
import SwiftUI

/// "I'm up to…" sheet matching web's `UpToDialog.tsx` + `UpToParts.tsx` + `upTo.ts`:
/// - Title "Which episode did you watch last?" + web subtitle
/// - Dark season tab strip (`bg-black/25`, 6 pt progress dots, `white/15` active tab)
/// - Shared web `MarkChip`s with monochrome `target` (double white ring),
///   `preview` (`white/22`), and `struck` (later watched episodes in that season)
/// - Live `upToHint` line + 3 web `When` radio cards (Just now / On release dates /
///   I don't remember) + white primary CTA button
struct UpToSheet: View {
    enum WhenKind: String, CaseIterable, Identifiable {
        case now
        case release
        case unknown

        var id: Self { self }

        var label: String {
            switch self {
            case .now: "Just now"
            case .release: "On release dates"
            case .unknown: "I don't remember"
            }
        }

        var shortLabel: String {
            switch self {
            case .now: "just now"
            case .release: "on release dates"
            case .unknown: "I don't remember when"
            }
        }

        func detail(time: String) -> String {
            switch self {
            case .now: "Dated today, \(time) · counts in Stats"
            case .release: "Each on its air day · counts in the year it aired"
            case .unknown: "Counts as watched, not in Stats by date"
            }
        }
    }

    private struct Plan {
        let mark: [Episode.Ref]
        let unmark: [Episode.Ref]
    }

    let page: SeriesPage
    let series: Series
    var initialTarget: Episode.Ref? = nil
    var defaultWhen: WhenKind = .unknown
    let toast: ToastCenter
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @State private var history: SeriesHistory?
    @State private var selectedSeason: Int = 1
    @State private var selectedTarget: Episode.Ref?
    @State private var whenKind: WhenKind = .unknown
    @State private var openedAt = Date.now
    @State private var saving = false
    @State private var failed = false

    var body: some View {
        let ground = Color(ink: series.art.backdropColor).mix(with: .black, by: 0.25, in: .device)
        NavigationStack {
            Group {
                if let history {
                    formBody(history, ground: ground)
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
            .navigationTitle("Which episode did you watch last?")
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .preferredColorScheme(.dark)
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
        .task {
            whenKind = defaultWhen
            openedAt = .now
            if let initialTarget {
                selectedTarget = initialTarget
                selectedSeason = initialTarget.seasonNumber
            }
            await loadHistory()
        }
    }

    private func formBody(_ history: SeriesHistory, ground: Color) -> some View {
        let activeSeason = history.seasons.first { $0.seasonNumber == selectedSeason } ?? history.seasons.first
        let plan = computePlan(in: history)
        let markSet = Set(plan.mark)
        let unmarkSet = Set(plan.unmark)
        let columns = [GridItem(.adaptive(minimum: 60), spacing: 6)]
        let go = goState(plan: plan)
        let timeString = openedAt.formatted(.dateTime.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits))

        return ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                Text("Marks it and everything before it. Later episodes of that season are unmarked.")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))

                if history.seasons.count > 1 {
                    seasonTabs(history.seasons)
                }

                if let activeSeason {
                    LazyVGrid(columns: columns, spacing: 6) {
                        ForEach(activeSeason.episodes) { episode in
                            let ref = Episode.Ref(seasonNumber: activeSeason.seasonNumber, episodeNumber: episode.episodeNumber)
                            let overlay: MarkChip.Overlay? = if selectedTarget == ref {
                                .target
                            } else if markSet.contains(ref) {
                                .preview
                            } else if unmarkSet.contains(ref) {
                                .struck
                            } else {
                                nil
                            }
                            // Suppress Next up's cyan ring so it never competes with the target ring (`UpToParts.tsx`)
                            let baseState = MarkChip.State.from(episode, isNextUp: false)
                            Button {
                                selectedTarget = ref
                            } label: {
                                MarkChip(
                                    label: MarkChip.episodeLabel(episode.episodeNumber),
                                    state: baseState == .next ? .open : baseState,
                                    overlay: overlay,
                                    groundColor: ground
                                )
                            }
                            .buttonStyle(.plain)
                            .disabled(!episode.isAired)
                            .accessibilityLabel("Up to \(episode.code) \(episode.title)")
                            .accessibilityAddTraits(selectedTarget == ref ? .isSelected : [])
                        }
                    }
                    .padding(.vertical, Spacing.s4)
                }

                Text(hintLine(in: history, plan: plan))
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(minHeight: 20, alignment: .leading)

                whenCards(time: timeString)

                HStack(spacing: Spacing.s12) {
                    Button("Cancel", action: onClose)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white.opacity(0.75))
                        .padding(.horizontal, Spacing.s16)
                        .frame(height: 44)
                        .buttonStyle(.plain)

                    Spacer(minLength: 0)

                    Button {
                        Task { await save(plan: plan) }
                    } label: {
                        HStack(spacing: Spacing.s8) {
                            if saving {
                                ProgressView()
                                    .controlSize(.small)
                                    .tint(.black)
                            }
                            Text(go.label)
                                .kitFont(.bodySm, weight: .semibold)
                                .lineLimit(1)
                        }
                        .foregroundStyle(go.disabled ? .white.opacity(0.6) : .black.opacity(0.9))
                        .padding(.horizontal, Spacing.s20)
                        .frame(height: 44)
                        .background(go.disabled ? .white.opacity(0.2) : .white, in: .capsule)
                    }
                    .buttonStyle(.plain)
                    .disabled(go.disabled || saving)
                }
                .padding(.top, Spacing.s8)
            }
            .padding(.horizontal, Spacing.s20)
            .padding(.top, Spacing.s12)
            .padding(.bottom, Spacing.s32)
        }
        .scrollIndicators(.hidden)
    }

    /// Web's `UpToTabs`: dark `bg-black/25` strip with 6 pt progress dots.
    private func seasonTabs(_ seasons: [SeriesHistory.SeasonGroup]) -> some View {
        ScrollView(.horizontal) {
            HStack(spacing: Spacing.s4) {
                ForEach(seasons) { season in
                    let selected = season.seasonNumber == selectedSeason
                    let dotColor: Color = if season.allAiredWatched {
                        .white
                    } else if season.watchedCount > 0 {
                        .white.opacity(0.6)
                    } else {
                        .white.opacity(0.25)
                    }
                    Button {
                        withAnimation(.snappy(duration: 0.2)) { selectedSeason = season.seasonNumber }
                    } label: {
                        HStack(spacing: 6) {
                            Circle()
                                .fill(dotColor)
                                .frame(width: 6, height: 6)
                            Text(verbatim: "Season \(season.seasonNumber)")
                                .kitFont(.bodySm, weight: .medium)
                                .foregroundStyle(selected ? .white : .white.opacity(0.6))
                        }
                        .padding(.horizontal, Spacing.s12)
                        .frame(height: 30)
                        .background(selected ? .white.opacity(0.15) : .clear, in: RoundedRectangle(cornerRadius: 7))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
            .padding(Spacing.s4)
            .background(.black.opacity(0.25), in: RoundedRectangle(cornerRadius: 10))
        }
        .scrollIndicators(.hidden)
    }

    /// Web's `UpToKinds`: 3 clean dark radio cards (`white/5` rest, `white/12` +
    /// `white/50` ring selected — zero cyan).
    private func whenCards(time: String) -> some View {
        let columns = pose == .closed
            ? [GridItem(.flexible())]
            : [GridItem(.flexible(), spacing: Spacing.s8), GridItem(.flexible(), spacing: Spacing.s8), GridItem(.flexible(), spacing: Spacing.s8)]

        return LazyVGrid(columns: columns, spacing: Spacing.s8) {
            ForEach(WhenKind.allCases) { option in
                let checked = whenKind == option
                let shape = RoundedRectangle(cornerRadius: 12)
                Button {
                    whenKind = option
                } label: {
                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        Text(option.label)
                            .kitFont(.bodySm, weight: .semibold)
                            .foregroundStyle(.white)
                        Text(option.detail(time: time))
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .padding(Spacing.s12)
                    .background(checked ? .white.opacity(0.12) : .white.opacity(0.05), in: shape)
                    .overlay {
                        if checked {
                            shape.strokeBorder(.white.opacity(0.5), lineWidth: 1)
                        }
                    }
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(checked ? .isSelected : [])
            }
        }
    }

    // MARK: - Plan calculation (`upToPlan`, `upToHint`, `upToGo`)

    private func computePlan(in history: SeriesHistory) -> Plan {
        guard let target = selectedTarget else { return Plan(mark: [], unmark: []) }
        var mark: [Episode.Ref] = []
        var unmark: [Episode.Ref] = []
        for season in history.seasons {
            for episode in season.episodes where episode.isAired {
                let ref = Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: episode.episodeNumber)
                if (ref.seasonNumber, ref.episodeNumber) <= (target.seasonNumber, target.episodeNumber) {
                    if !episode.isWatched && episode.mark != .skipped {
                        mark.append(ref)
                    }
                } else if season.seasonNumber == target.seasonNumber && episode.isWatched {
                    unmark.append(ref)
                }
            }
        }
        return Plan(mark: mark, unmark: unmark)
    }

    private func hintLine(in history: SeriesHistory, plan: Plan) -> String {
        guard let target = selectedTarget else { return "Pick the last episode you saw." }
        let title = history.seasons
            .first { $0.seasonNumber == target.seasonNumber }?
            .episodes.first { $0.episodeNumber == target.episodeNumber }?.title
        let code = formatCode(target)
        let name = (title?.isEmpty == false) ? "\(code) \(title!)" : code
        let marksText = plan.mark.isEmpty
            ? "nothing new to mark"
            : "marks \(plan.mark.count) (\(codeRange(plan.mark)))"
        let unmarksText = plan.unmark.isEmpty
            ? ""
            : " · unmarks \(plan.unmark.count) (\(codeRange(plan.unmark)))"
        return "Up to \(name) · \(marksText)\(unmarksText)"
    }

    private func goState(plan: Plan) -> (label: String, disabled: Bool) {
        guard selectedTarget != nil else { return ("Pick an episode", true) }
        if !plan.mark.isEmpty {
            let word = plan.mark.count == 1 ? "episode" : "episodes"
            return ("Mark \(plan.mark.count) \(word) · \(whenKind.shortLabel)", false)
        }
        if !plan.unmark.isEmpty {
            return ("Unmark \(plan.unmark.count)", false)
        }
        return ("Nothing to change", true)
    }

    private func formatCode(_ ref: Episode.Ref) -> String {
        String(format: "S%02dE%02d", ref.seasonNumber, ref.episodeNumber)
    }

    private func codeRange(_ refs: [Episode.Ref]) -> String {
        guard let first = refs.first else { return "" }
        guard refs.count > 1, let last = refs.last else { return formatCode(first) }
        return "\(formatCode(first))–\(formatCode(last))"
    }

    private func resolvedWhen() -> MarkWhen {
        switch whenKind {
        case .now: .now
        case .release: .localRelease()
        case .unknown: .unknown
        }
    }

    private func save(plan: Plan) async {
        guard !plan.mark.isEmpty || !plan.unmark.isEmpty else { return }
        saving = true
        defer { saving = false }
        let when = resolvedWhen()
        do {
            if !plan.mark.isEmpty {
                let items = plan.mark.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: when) }
                _ = try await page.apply(.markEpisodes(items))
            }
            if !plan.unmark.isEmpty {
                _ = try await page.apply(.unmarkEpisodes(plan.unmark))
            }
            onClose()
            if !plan.mark.isEmpty {
                let word = plan.mark.count == 1 ? "episode" : "episodes"
                toast.show("Marked \(plan.mark.count) \(word) watched")
            } else {
                let word = plan.unmark.count == 1 ? "episode" : "episodes"
                toast.show("Unmarked \(plan.unmark.count) \(word)")
            }
        } catch {
            toast.show("Couldn't save watch changes")
        }
    }

    private func loadHistory() async {
        failed = false
        do {
            let loaded = try await page.loadHistory()
            history = loaded
            if initialTarget == nil {
                if let next = page.me?.nextUp?.seasonNumber {
                    selectedSeason = next
                } else if let first = loaded.seasons.first?.seasonNumber {
                    selectedSeason = first
                }
            }
        } catch {
            failed = history == nil
        }
    }
}
