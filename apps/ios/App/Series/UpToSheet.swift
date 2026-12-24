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
    let toast: ToastCenter
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @State private var measuredHeight: CGFloat = 0
    @State private var bar = FittedSheet.barEstimate

    var body: some View {
        NavigationStack {
            ScrollView {
                UpToPanelBody(
                    page: page,
                    series: series,
                    initialTarget: initialTarget,
                    horizontalPadding: pose == .tall ? Spacing.s24 : Spacing.s20,
                    holdsHeight: true,
                    toast: toast,
                    onClose: onClose
                )
                .measuresSheetContent($measuredHeight)
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
            .measuresSheetBar($bar)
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
            return [FittedSheet.detent(content: measuredHeight, bar: bar), .large]
        }
        return [.medium, .large]
    }
}

/// Pure content body for "I'm up to…" with NO nested `NavigationStack` or sheet
/// presentation modifiers, shared by:
/// - `UpToSheet` (Open Portrait `.sheet` & Watch History `.sheet`)
/// - Closed Duo: `ClosedBottomCard` `.fit` + `CardLiquidGlassFill`
/// - Open Wide: `SeriesWidePanels`' inspector + `PanelMaterialFill`
struct UpToPanelBody: View {
    let page: SeriesPage
    let series: Series
    var initialTarget: Episode.Ref? = nil
    var defaultWhen: UpToWhen = .unknown
    var horizontalPadding: CGFloat = Spacing.s20
    var showQuestionHeading: Bool = false
    /// A sheet fitted to this body keeps its height, and the buttons their
    /// place, when a shorter season is picked.
    var holdsHeight = false
    let toast: ToastCenter
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    /// What the viewer picked, nil until they do.
    @State private var pickedSeason: Int?
    @State private var pickedTarget: Episode.Ref?
    @State private var pickedWhen: UpToWhen?
    @State private var openedAt = Date.now
    @State private var saving = false
    @State private var failed = false
    @State private var selectionTapTick = 0
    @State private var savedTick = 0

    private var selectedTarget: Episode.Ref? { pickedTarget ?? initialTarget }
    private var whenKind: UpToWhen { pickedWhen ?? defaultWhen }

    /// The season on show: the viewer's pick, else that of the episode it
    /// opened with, else Up next's, however late that is known.
    private func shownSeason(of numbers: [Int]) -> Int {
        let asked = pickedSeason ?? initialTarget?.seasonNumber ?? page.me?.nextUp?.seasonNumber
        guard let asked, numbers.contains(asked) else { return numbers.first ?? 1 }
        return asked
    }

    var body: some View {
        let ground = Color(ink: series.art.backdropColor).mix(with: .black, by: 0.25, in: .device)
        // The page's history, drawn synchronously so cached opens never flash a
        // loading state, and kept by every write while the sheet is open.
        let activeHistory = page.history

        Group {
            if let activeHistory {
                formBody(activeHistory, ground: ground)
            } else if failed {
                RetryLine(message: .sectionUnavailable("Watch history"), look: .row) {
                    await loadHistory()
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
        .task { await loadHistory() }
    }

    /// The question (where the panel asks it) and what marking up to does.
    @ViewBuilder private var intro: some View {
        if showQuestionHeading {
            Text("Which episode did you watch last?")
                .kitFont(.title3)
                .foregroundStyle(.white)
        }

        Text("Marks it and everything before it. Later episodes of that season are unmarked.")
            .kitFont(.meta)
            .foregroundStyle(.white.opacity(0.6))
            .fixedSize(horizontal: false, vertical: true)
    }

    private var columns: [GridItem] { [GridItem(.adaptive(minimum: 60), spacing: Spacing.s8)] }

    private var timeString: String {
        openedAt.formatted(.dateTime.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits))
    }

    private var loadingBody: some View {
        let seasons = series.seasons.filter { $0.number > 0 }
        // The selected season's own size, so its grid doesn't grow on load.
        let shown = shownSeason(of: seasons.map(\.number))
        let chips = Series.SeasonOption.ghostChips(seasons.first { $0.number == shown })

        return VStack(alignment: .leading, spacing: Spacing.s16) {
            intro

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
                ForEach(0..<chips, id: \.self) { _ in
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
                // Close is the header's (or the sheet bar's): no Cancel here.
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
        let shown = shownSeason(of: seasons.map(\.seasonNumber))
        let activeSeason = seasons.first { $0.seasonNumber == shown }
        let plan = history.upToPlan(target: selectedTarget)
        let markSet = Set(plan.mark)
        let unmarkSet = Set(plan.unmark)
        let go = plan.actionState(when: whenKind)

        return VStack(alignment: .leading, spacing: Spacing.s16) {
            intro

            if seasons.count > 1 {
                UpToSeasonSelector(
                    seasons: seasons,
                    activeNumber: shown,
                    onSelect: { number in
                        selectionTapTick += 1
                        pickedSeason = number
                    }
                )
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
                            pickedTarget = ref
                            // Saving moves Up next on: its season stays here.
                            pickedSeason = ref.seasonNumber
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
                .heldHeight(holdsHeight, alignment: .topLeading)
            }

            Text(plan.hintLine(in: history))
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
                .frame(minHeight: 20, alignment: .leading)

            whenCards(time: timeString)

            HStack(spacing: Spacing.s12) {
                // Close is the header's (or the sheet bar's): no Cancel here.
                Spacer(minLength: 0)

                Button {
                    Task { await save(plan: plan, from: history) }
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
                    pickedWhen = option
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

    /// Saves from the history the form drew (`page.history`), so the plan
    /// is what the member saw.
    private func save(plan: UpToPlan, from history: SeriesHistory) async {
        guard let press = history.upToPress(target: plan.target, when: whenKind) else { return }
        saving = true
        defer { saving = false }
        guard await page.press(press, toast: toast) else { return }
        savedTick += 1
        onClose()
    }

    private func loadHistory() async {
        failed = false
        do throws(LoadError) {
            _ = try await page.loadHistory()
        } catch {
            failed = page.history == nil && !error.isCancellation
        }
    }
}
