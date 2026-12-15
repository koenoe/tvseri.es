import Core
import SwiftUI

/// Native series focus card sheet for Watching ("I'm up to…", "Just started",
/// "Seen it all", or "Watchlist" for upcoming) and Watched ("All of it",
/// "Up to season n").
///
/// Uses `SeriesHero`'s `HeroShade` (sharp backdrop dissolving into the
/// saturated ambient blur and `groundColor`) inside `.presentationBackground`
/// so the card matches the rest of the app with zero seams. The rich stage is
/// non-scrollable and anchored to the foot; opening "I'm up to…" swaps in the
/// compact Back header + episode picker.
struct WelcomeSeriesCard: View {
    let part: SetupPart
    let tile: WelcomeTile
    var state: WelcomeState?
    let welcome: Welcome
    let onBackdrop: (String, String?) -> Void
    let onAnswer: (WelcomeAnswer, SeriesPage) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var page: SeriesPage?
    @State private var pickingUpTo = false
    @State private var selectedSeason = 1
    @State private var historyFailed = false

    private var resolvedSeries: Series? {
        if let series = page?.series { return series }
        let region = model.me?.region ?? Locale.appRegion
        return model.cached(.series(tile.seriesId, region: region))
    }

    private var colorHex: String {
        resolvedSeries?.art.backdropColor ?? tile.backdropColor ?? ""
    }

    private var groundColor: Color {
        Color(ink: colorHex)
    }

    private var backdropPath: String {
        resolvedSeries?.art.backdrop ?? ""
    }

    var body: some View {
        let wide = pose == .wide

        NavigationStack {
            cardStage
                .frame(maxWidth: wide ? 560 : .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                .padding(.horizontal, Spacing.page)
                .padding(.bottom, Spacing.s24)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                .containerBackground(.clear, for: .navigation)
                .sheetChrome()
                .toolbar {
                    SheetClose { dismiss() }
                }
        }
        .presentationDetents(detents)
        .presentationSizing(.page)
        .presentationDragIndicator(.visible)
        .presentationBackground {
            GeometryReader { proxy in
                ZStack(alignment: .top) {
                    groundColor
                    HeroShade(
                        kind: .show,
                        backdrop: backdropPath,
                        color: colorHex,
                        includeReachInFrame: true,
                        height: heroHeight(for: proxy.size.height)
                    )
                    .environment(\.windowSize, proxy.size)
                }
                .frame(width: proxy.size.width, height: proxy.size.height, alignment: .top)
            }
            .ignoresSafeArea()
        }
        .task(id: tile.seriesId) {
            let region = model.me?.region ?? Locale.appRegion
            let created = SeriesPage(id: tile.seriesId, region: region, model: model)
            page = created
            historyFailed = false
            await created.load()
            if let series = created.series {
                if !series.art.backdrop.isEmpty {
                    onBackdrop(series.art.backdrop, series.art.backdropColor)
                }
                if let first = created.history?.seasonsToOffer.first {
                    selectedSeason = first
                }
            }
            if created.history == nil {
                do {
                    _ = try await created.loadHistory()
                    if let first = created.history?.seasonsToOffer.first {
                        selectedSeason = first
                    }
                } catch {
                    if !Task.isCancelled {
                        historyFailed = true
                    }
                }
            }
        }
    }

    // MARK: Swappable Card Stage

    /// When "I'm up to…" opens, the rich block (logo, facts, synopsis, answer
    /// pills) folds away and the compact Back header + glass episode picker
    /// takes its place with a smooth rise/crossfade (`fmswap` in the design).
    private var cardStage: some View {
        ZStack(alignment: .bottomLeading) {
            if pickingUpTo {
                upToStage
                    .id("picker")
                    .transition(swapTransition)
            } else {
                richStage
                    .id("rich")
                    .transition(swapTransition)
            }
        }
        .animation(swapAnimation, value: pickingUpTo)
    }

    /// Fixed detent per pose so the sheet never jumps as metadata loads or
    /// when swapping between the rich card and the season/episode picker.
    private var detents: Set<PresentationDetent> {
        switch pose {
        case .closed: [.height(600)]
        case .tall: [.height(640)]
        case .wide: [.large]
        }
    }

    private var richStage: some View {
        let compact = pose == .closed
        let titleBox = compact ? CGSize(width: 240, height: 60) : CGSize(width: 300, height: 74)
        let metaTop = compact ? Spacing.s16 : Spacing.s24
        let blockTop = Spacing.s20

        return VStack(alignment: .leading, spacing: 0) {
            TitleArt(
                logo: resolvedSeries?.art.logo ?? "",
                title: resolvedSeries?.title ?? tile.title,
                variant: .hero,
                box: titleBox,
                lines: pose == .wide ? 2 : 1
            )
            .accessibilityAddTraits(.isHeader)

            metadataSection(metaTop: metaTop, blockTop: blockTop)

            answersSection
                .padding(.top, blockTop)
        }
    }

    /// Sizes the backdrop dissolve to the fitted portrait sheet (so the art
    /// reaches cleanly into the title with no dead olive gap) and full height
    /// on Duo Open Wide.
    private func heroHeight(for sheetHeight: CGFloat) -> CGFloat {
        switch pose {
        case .closed: min(sheetHeight * 0.56, 330)
        case .tall: min(sheetHeight * 0.6, 380)
        case .wide: max(sheetHeight, 520)
        }
    }

    private var upToStage: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Button {
                withAnimation(swapAnimation) { pickingUpTo = false }
            } label: {
                HStack(spacing: Spacing.s6) {
                    GlyphIcon(glyph: .chevronLeft16, size: 14)
                        .accessibilityHidden(true)
                    Text(verbatim: welcome.actions.back)
                        .kitFont(.bodySm, weight: .medium)
                }
                .foregroundStyle(.white.opacity(0.8))
                .padding(.vertical, Spacing.s4)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)

            if part == .watching {
                WelcomeUpToPanel(
                    welcome: welcome,
                    history: page?.history,
                    failed: historyFailed,
                    selectedSeason: $selectedSeason,
                    onRetry: retryHistory,
                    onPick: { submit(.upTo($0)) }
                )
            } else {
                seasonStopPanel
            }
        }
    }

    /// In-place glass season grid for Watched shows with 6+ seasons.
    private var seasonStopPanel: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let stopSeasons = Array(offeredSeasons.dropLast())
        let columns = [GridItem(.adaptive(minimum: 88), spacing: Spacing.s8)]
        let grid = LazyVGrid(columns: columns, spacing: Spacing.s8) {
            ForEach(stopSeasons, id: \.self) { season in
                Button {
                    submit(.season(season))
                } label: {
                    Text(verbatim: "Season \(season)")
                        .kitFont(.bodySm, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.9))
                        .frame(maxWidth: .infinity)
                        .frame(height: 40)
                        .background(.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 10))
                        .overlay {
                            RoundedRectangle(cornerRadius: 10)
                                .strokeBorder(.white.opacity(0.14), lineWidth: 1)
                        }
                }
                .buttonStyle(.plain)
            }
        }

        return VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: welcome.watched.question)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                Text(verbatim: welcome.watched.seasonNote)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.65))
                    .fixedSize(horizontal: false, vertical: true)
            }

            ViewThatFits(in: .vertical) {
                grid
                ScrollView {
                    grid
                }
                .scrollIndicators(.hidden)
            }
            .frame(maxHeight: 196)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.s20)
        .background(.ultraThinMaterial, in: shape)
        .background(.white.opacity(0.06), in: shape)
        .overlay {
            shape.strokeBorder(.white.opacity(0.14), lineWidth: 1)
        }
    }

    private var swapAnimation: Animation? {
        reduceMotion ? nil : .snappy(duration: 0.28)
    }

    private var swapTransition: AnyTransition {
        if reduceMotion {
            return .opacity
        }
        return .asymmetric(
            insertion: .opacity.combined(with: .offset(y: 12)),
            removal: .opacity.combined(with: .offset(y: -8))
        )
    }

    // MARK: Metadata

    /// Follows `SeriesHero`'s order and components: `HeroMetaRow` (year,
    /// seasons, shortened genres, age rating and service badge on one clean
    /// line without genre navigation links), three-line synopsis, then
    /// `IMDbRating` beneath the synopsis.
    @ViewBuilder
    private func metadataSection(metaTop: CGFloat, blockTop: CGFloat) -> some View {
        if let series = resolvedSeries {
            let facts = series.meta.prefix(3).map { fact in
                HeroFact(kind: fact.kind, icon: fact.icon, text: fact.text)
            }
            if !facts.isEmpty || series.contentRating != nil || resolvedProvider != nil {
                HeroMetaRow(
                    facts: facts,
                    rating: series.contentRating,
                    provider: resolvedProvider
                )
                .padding(.top, metaTop)
            }
            let synopsis = Welcome.excerpt(series.description)
            if !synopsis.isEmpty {
                Text(verbatim: synopsis)
                    .kitFont(.synopsis)
                    .foregroundStyle(.white.opacity(pose == .wide ? 0.8 : 0.85))
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, blockTop)
            }
            if let imdb = series.imdb, imdb.rating != nil {
                IMDbRating(imdb: Series.IMDb(rating: imdb.rating, url: nil))
                    .padding(.top, blockTop)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: Spacing.s12) {
                    GhostLine(.meta, width: .points(44))
                    GhostLine(.meta, width: .points(72))
                    GhostLine(.meta, width: .points(116))
                    Spacer(minLength: 0)
                    Ghost(shape: RoundedRectangle(cornerRadius: 6))
                        .frame(width: 24, height: 24)
                }
                .padding(.top, metaTop)

                VStack(alignment: .leading, spacing: Spacing.s6) {
                    GhostLine(.synopsis, width: .fraction(0.96))
                    GhostLine(.synopsis, width: .fraction(0.88))
                    GhostLine(.synopsis, width: .fraction(0.62))
                }
                .padding(.top, blockTop)

                Ghost(shape: RoundedRectangle(cornerRadius: 6))
                    .frame(width: 84, height: 22)
                    .padding(.top, blockTop)
            }
            .ghostPulse()
            .accessibilityHidden(true)
        }
    }

    private var resolvedProvider: Series.Provider? {
        page?.me?.provider ?? resolvedSeries?.provider
    }

    // MARK: Answers

    @ViewBuilder
    private var answersSection: some View {
        if let premiere = tile.premiere {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(verbatim: Welcome.fill(welcome.watching.notOut, ["premiere": premiere]))
                    .kitFont(.bodySm)
                    .foregroundStyle(Color.pinkLight)
                    .fixedSize(horizontal: false, vertical: true)
                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                    answerButton(welcome.watching.answers.watchlist, glyph: .bookmark13, primary: true) {
                        submit(.watchlist)
                    }
                    if state != nil {
                        answerButton(welcome.watching.answers.remove, glyph: nil, primary: false) {
                            submit(.remove)
                        }
                    }
                }
                statePill
            }
        } else if part == .watching {
            let hasState = state != nil
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(verbatim: welcome.watching.question)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.8))
                // Prototype `.fmans.n3` / `.n4`: even row on Wide; 2 + 1 (or 2×2 with Remove) on Closed & Tall.
                if pose == .wide {
                    HStack(spacing: Spacing.s8) {
                        upToAnswerButton
                        answerButton(welcome.watching.answers.started, glyph: .play16, primary: false, fullWidth: true) {
                            submit(.started)
                        }
                        answerButton(welcome.watching.answers.seenAll, glyph: .check16, primary: false, fullWidth: true) {
                            submit(.seenAll)
                        }
                        if hasState {
                            answerButton(welcome.watching.answers.remove, glyph: nil, primary: false, fullWidth: true) {
                                submit(.remove)
                            }
                        }
                    }
                    .fixedSize(horizontal: false, vertical: true)
                } else {
                    VStack(spacing: Spacing.s8) {
                        HStack(spacing: Spacing.s8) {
                            upToAnswerButton
                            answerButton(welcome.watching.answers.started, glyph: .play16, primary: false, fullWidth: true) {
                                submit(.started)
                            }
                        }
                        .fixedSize(horizontal: false, vertical: true)
                        HStack(spacing: Spacing.s8) {
                            answerButton(welcome.watching.answers.seenAll, glyph: .check16, primary: false, fullWidth: true) {
                                submit(.seenAll)
                            }
                            if hasState {
                                answerButton(welcome.watching.answers.remove, glyph: nil, primary: false, fullWidth: true) {
                                    submit(.remove)
                                }
                            }
                        }
                        .fixedSize(horizontal: false, vertical: true)
                    }
                }
                statePill
            }
        } else {
            let seasons = offeredSeasons
            let stopSeasons = Array(seasons.dropLast())
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(verbatim: welcome.watched.question)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.8))
                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                    answerButton(welcome.watched.allOfIt, glyph: .check16, primary: true) {
                        submit(.seenAll)
                    }
                    if seasons.count > UpToSeasonSelector.compactLimit {
                        answerButton("Pick a season", glyph: .season13, primary: false) {
                            withAnimation(swapAnimation) { pickingUpTo = true }
                        }
                    } else {
                        ForEach(stopSeasons, id: \.self) { season in
                            let label = Welcome.fill(welcome.watched.upToSeason, ["n": String(season)])
                            answerButton(label, glyph: nil, primary: false) {
                                submit(.season(season))
                            }
                        }
                    }
                    if state != nil {
                        answerButton(welcome.watching.answers.remove, glyph: nil, primary: false) {
                            submit(.remove)
                        }
                    }
                }
                statePill
            }
        }
    }

    @ViewBuilder
    private var statePill: some View {
        if let state {
            let glyph: Glyph = switch state.kind {
            case .watching: .play16
            case .watchlist: .bookmark13
            case .finished, .upToDate, .unknown: .check13
            }
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: glyph, size: 13)
                    .accessibilityHidden(true)
                Text(verbatim: state.label)
                    .kitFont(.caption)
            }
            .foregroundStyle(.white.opacity(0.8))
            .padding(.horizontal, Spacing.s12)
            .padding(.vertical, Spacing.s6)
            .background(.white.opacity(0.08), in: .capsule)
        }
    }

    // MARK: Helpers

    private func retryHistory() async {
        guard let page else { return }
        historyFailed = false
        do {
            _ = try await page.loadHistory()
            if let first = page.history?.seasonsToOffer.first {
                selectedSeason = first
            }
        } catch {
            if !Task.isCancelled {
                historyFailed = true
            }
        }
    }

    private var offeredSeasons: [Int] {
        if let history = page?.history {
            return history.seasonsToOffer
        }
        return resolvedSeries?.seasons.filter { $0.number > 0 }.map(\.number).sorted() ?? []
    }

    private var upToAnswerButton: some View {
        Button {
            withAnimation(swapAnimation) { pickingUpTo = true }
        } label: {
            CapsuleLabel(verbatim: welcome.watching.answers.upTo, glyph: .season13, size: .md)
        }
        .buttonStyle(.primaryCapsule(.md, leadingIcon: true, fullWidth: true))
    }

    @ViewBuilder
    private func answerButton(
        _ title: String,
        glyph: Glyph?,
        primary: Bool,
        fullWidth: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        let button = Button(action: action) {
            if let glyph {
                CapsuleLabel(verbatim: title, glyph: glyph, size: .md)
            } else {
                Text(verbatim: title)
            }
        }

        if primary {
            button.buttonStyle(.primaryCapsule(.md, leadingIcon: glyph != nil, fullWidth: fullWidth))
        } else {
            button.buttonStyle(.borderedCapsule(.md, leadingIcon: glyph != nil, fullWidth: fullWidth))
        }
    }

    /// Fires the optimistic write and dismisses immediately so taps never wait
    /// on the network.
    private func submit(_ answer: WelcomeAnswer) {
        let region = model.me?.region ?? Locale.appRegion
        let target = page ?? SeriesPage(id: tile.seriesId, region: region, model: model)
        onAnswer(answer, target)
        dismiss()
    }
}
