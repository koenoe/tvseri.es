import Core
import SwiftUI

/// "I'm up to…" native sheet (Open Portrait `.sheet` & Watch History `.sheet`),
/// styled identically to `SynopsisSheet`: default system Liquid Glass sheet
/// surface, content-measured height detent up to `.large` (never towering
/// full-screen for a short show), inline centred title, and 44 pt `SheetClose`.
struct UpToSheet: View {
    let page: SeriesPage
    let series: Series
    var initialTarget: Episode.Ref? = nil
    var defaultWhen: UpToWhen = .unknown
    let toast: ToastCenter
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @State private var measuredHeight: CGFloat = 0

    static let barHeight: CGFloat = 66

    var body: some View {
        NavigationStack {
            ScrollView {
                UpToPanelBody(
                    page: page,
                    series: series,
                    initialTarget: initialTarget,
                    defaultWhen: defaultWhen,
                    horizontalPadding: pose == .tall ? Spacing.s24 : Spacing.s20,
                    toast: toast,
                    onClose: onClose
                )
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measuredHeight = $0 }
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
            .navigationTitle("Which episode did you watch last?")
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .presentationDetents(detents)
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
        .overlay {
            ToastOverlay(center: toast)
        }
    }

    private var detents: Set<PresentationDetent> {
        if measuredHeight > 0 {
            return [.height(measuredHeight + Self.barHeight), .large]
        }
        return [.medium, .large]
    }
}

/// Pure content body for "I'm up to…" with NO nested `NavigationStack` or sheet
/// presentation modifiers, shared by:
/// - `UpToSheet` (Open Portrait `.sheet` & Watch History `.sheet`)
/// - `SeriesInspector` on Closed Duo (`ClosedBottomCard` `.fit` + `CardLiquidGlassFill`)
/// - `SeriesInspector` on Open Wide (`wideInspector` + `PanelMaterialFill`)
struct UpToPanelBody: View {
    let page: SeriesPage
    let series: Series
    var initialTarget: Episode.Ref? = nil
    var defaultWhen: UpToWhen = .unknown
    var horizontalPadding: CGFloat = Spacing.s20
    var showQuestionHeading: Bool = false
    let toast: ToastCenter
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @State private var history: SeriesHistory?
    @State private var selectedSeason: Int = 1
    @State private var selectedTarget: Episode.Ref?
    @State private var whenKind: UpToWhen = .unknown
    @State private var openedAt = Date.now
    @State private var saving = false
    @State private var failed = false
    @State private var selectionTapTick = 0
    @State private var savedTick = 0

    var body: some View {
        let ground = Color(ink: series.art.backdropColor).mix(with: .black, by: 0.25, in: .device)
        // Read `page.history` synchronously so cached opens never flash a 1-frame loading state.
        let activeHistory = history ?? page.history

        Group {
            if let activeHistory {
                formBody(activeHistory, ground: ground)
            } else if failed {
                RetryLine(message: .episodeUnavailable) {
                    Task { await loadHistory() }
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, Spacing.s48)
            } else {
                loadingBody
            }
        }
        .padding(.horizontal, horizontalPadding)
        .padding(.top, Spacing.s16)
        .padding(.bottom, Spacing.s24 + Spacing.s4)
        .sensoryFeedback(.selection, trigger: selectionTapTick)
        .sensoryFeedback(.success, trigger: savedTick)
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

    private var loadingBody: some View {
        let seasons = series.seasons.filter { $0.number > 0 }
        let columns = [GridItem(.adaptive(minimum: 60), spacing: Spacing.s8)]
        let timeString = openedAt.formatted(.dateTime.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits))

        return VStack(alignment: .leading, spacing: Spacing.s16) {
            if showQuestionHeading {
                Text("Which episode did you watch last?")
                    .kitFont(.title3)
                    .foregroundStyle(.white)
            }

            Text("Marks it and everything before it. Later episodes of that season are unmarked.")
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)

            if seasons.count > 1 {
                ScrollView(.horizontal) {
                    HStack(spacing: Spacing.s4) {
                        ForEach(seasons) { season in
                            HStack(spacing: 6) {
                                Circle()
                                    .fill(.white.opacity(0.25))
                                    .frame(width: 6, height: 6)
                                Text(season.name)
                                    .kitFont(.bodySm, weight: .medium)
                                    .foregroundStyle(.white.opacity(0.6))
                            }
                            .padding(.horizontal, Spacing.s12)
                            .frame(height: 30)
                        }
                    }
                    .padding(Spacing.s4)
                    .background(.black.opacity(0.25), in: RoundedRectangle(cornerRadius: 10))
                }
                .scrollIndicators(.hidden)
                .disabled(true)
            }

            LazyVGrid(columns: columns, spacing: Spacing.s12 + Spacing.s2) {
                ForEach(0..<10, id: \.self) { _ in
                    Ghost(shape: RoundedRectangle(cornerRadius: 9))
                        .frame(height: 30)
                }
            }
            .padding(.vertical, Spacing.s4)
            .ghostPulse()
            .accessibilityHidden(true)

            Text("Pick the last episode you saw.")
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .frame(minHeight: 20, alignment: .leading)

            whenCards(time: timeString)
                .disabled(true)
                .opacity(0.75)

            HStack(spacing: Spacing.s12) {
                Button("Cancel", action: onClose)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.75))
                    .padding(.horizontal, Spacing.s16)
                    .frame(height: 44)
                    .buttonStyle(.plain)

                Spacer(minLength: 0)

                Text("Pick an episode")
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.horizontal, Spacing.s20)
                    .frame(height: 44)
                    .background(.white.opacity(0.2), in: .capsule)
            }
            .padding(.top, Spacing.s8)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func formBody(_ history: SeriesHistory, ground: Color) -> some View {
        let seasons = history.regularSeasons
        let activeSeason = seasons.first { $0.seasonNumber == selectedSeason } ?? seasons.first
        let plan = history.upToPlan(target: selectedTarget)
        let markSet = Set(plan.mark)
        let unmarkSet = Set(plan.unmark)
        let columns = [GridItem(.adaptive(minimum: 60), spacing: Spacing.s8)]
        let go = plan.actionState(when: whenKind)
        let timeString = openedAt.formatted(.dateTime.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits))

        return VStack(alignment: .leading, spacing: Spacing.s16) {
            if showQuestionHeading {
                Text("Which episode did you watch last?")
                    .kitFont(.title3)
                    .foregroundStyle(.white)
            }

            Text("Marks it and everything before it. Later episodes of that season are unmarked.")
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)

            if seasons.count > 1 {
                seasonTabs(seasons)
            }

            if let activeSeason {
                LazyVGrid(columns: columns, spacing: Spacing.s12 + Spacing.s2) {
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
                            selectionTapTick += 1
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

            Text(plan.hintLine(in: history))
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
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
        .frame(maxWidth: .infinity, alignment: .leading)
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
                        selectionTapTick += 1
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
                        .frame(minHeight: 30)
                        .background(selected ? .white.opacity(0.15) : .clear, in: RoundedRectangle(cornerRadius: 7))
                        .padding(.vertical, Spacing.s6 + 1)
                        .contentShape(.rect)
                        .padding(.vertical, -(Spacing.s6 + 1))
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
        let singleColumn = pose == .closed || pose == .wide
        let columns = singleColumn
            ? [GridItem(.flexible())]
            : [GridItem(.flexible(), spacing: Spacing.s8), GridItem(.flexible(), spacing: Spacing.s8), GridItem(.flexible(), spacing: Spacing.s8)]

        return LazyVGrid(columns: columns, spacing: Spacing.s8) {
            ForEach(UpToWhen.allCases) { option in
                let checked = whenKind == option
                let shape = RoundedRectangle(cornerRadius: 12)
                Button {
                    selectionTapTick += 1
                    whenKind = option
                } label: {
                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        HStack(spacing: Spacing.s6) {
                            Text(option.label)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                            if option == .unknown {
                                Text("New")
                                    .kitFont(.overline)
                                    .foregroundStyle(.white.opacity(0.8))
                                    .padding(.horizontal, Spacing.s6)
                                    .frame(height: 18)
                                    .background(.white.opacity(0.12), in: .capsule)
                            }
                        }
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

    private func save(plan: UpToPlan) async {
        guard !plan.isEmpty else { return }
        saving = true
        defer { saving = false }
        let when = whenKind.markWhen
        let priorUnmarked = history?.restoreItems(for: plan.unmark) ?? []
        do {
            if !plan.mark.isEmpty {
                let items = plan.mark.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: when) }
                _ = try await page.apply(.markEpisodes(items))
            }
            if !plan.unmark.isEmpty {
                _ = try await page.apply(.unmarkEpisodes(plan.unmark))
            }
            savedTick += 1
            onClose()
            let markedRefs = plan.mark
            let unmarkedRefs = plan.unmark
            toast.show(plan.savedMessage(), undoLabel: "Undo") {
                if !markedRefs.isEmpty {
                    _ = try? await page.apply(.unmarkEpisodes(markedRefs))
                }
                if !unmarkedRefs.isEmpty {
                    let restore = priorUnmarked.isEmpty
                        ? unmarkedRefs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: .now) }
                        : priorUnmarked
                    _ = try? await page.apply(.markEpisodes(restore))
                }
            }
        } catch {
            toast.show(MarkingCopy.errorMessage)
        }
    }

    private func loadHistory() async {
        failed = false
        do {
            let loaded = try await page.loadHistory()
            history = loaded
            let seasons = loaded.regularSeasons
            if initialTarget == nil {
                if let next = page.me?.nextUp?.seasonNumber,
                   seasons.contains(where: { $0.seasonNumber == next }) {
                    selectedSeason = next
                } else if let first = seasons.first?.seasonNumber {
                    selectedSeason = first
                }
            }
        } catch {
            failed = history == nil
        }
    }
}
