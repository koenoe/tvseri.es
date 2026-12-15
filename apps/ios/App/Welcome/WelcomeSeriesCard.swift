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
    @State private var measuredHeight: CGFloat = 0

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
            Group {
                if wide {
                    cardStage
                        .frame(maxWidth: 560, maxHeight: .infinity, alignment: .bottomLeading)
                        .padding(.horizontal, Spacing.page)
                        .padding(.bottom, Spacing.s24)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                } else {
                    ScrollView {
                        cardStage
                            .padding(.top, pickingUpTo ? Spacing.s8 : (pose == .closed ? 140 : 180))
                            .padding(.horizontal, Spacing.page)
                            .padding(.bottom, Spacing.s24)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .measuresSheetContent($measuredHeight)
                    }
                    .scrollIndicators(.hidden)
                    .scrollBounceBehavior(.basedOnSize)
                }
            }
            .containerBackground(.clear, for: .navigation)
            .navigationTitle(Text(verbatim: (!wide && pickingUpTo) ? (resolvedSeries?.title ?? tile.title) : ""))
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                if !wide && pickingUpTo {
                    ToolbarItem(placement: .cancellationAction) {
                        Button {
                            withAnimation(swapAnimation) { pickingUpTo = false }
                        } label: {
                            Image(systemName: "chevron.left")
                                .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                                .foregroundStyle(.primary)
                        }
                        .buttonStyle(.glassCircle(SheetClose.diameter))
                        .accessibilityLabel(Text(verbatim: welcome.actions.back))
                    }
                    .sharedBackgroundVisibility(.hidden)

                    ToolbarItem(placement: .confirmationAction) {
                        CloseCircleButton { dismiss() }
                    }
                    .sharedBackgroundVisibility(.hidden)
                } else {
                    SheetClose { dismiss() }
                }
            }
        }
        .presentationDetents(detents)
        .presentationSizing(.page)
        .presentationDragIndicator(.visible)
        .presentationContentInteraction(pickingUpTo ? .scrolls : .automatic)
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
                    .opacity(pickingUpTo ? (wide ? 0.3 : 0.12) : 1)
                    .animation(swapAnimation, value: pickingUpTo)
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
        ZStack(alignment: pose == .wide ? .bottomLeading : .topLeading) {
            if pickingUpTo {
                if pose == .wide {
                    ScrollView {
                        upToStage
                            .padding(.top, Spacing.s16)
                    }
                    .scrollIndicators(.hidden)
                    .scrollBounceBehavior(.basedOnSize)
                    .id("picker")
                    .transition(swapTransition)
                } else {
                    upToStage
                        .id("picker")
                        .transition(swapTransition)
                }
            } else {
                richStage
                    .id("rich")
                    .transition(swapTransition)
            }
        }
        .animation(swapAnimation, value: pickingUpTo)
    }

    private var detents: Set<PresentationDetent> {
        if pose == .wide {
            return [.large]
        }
        if measuredHeight > 0 {
            let fitted = FittedSheet.detent(content: measuredHeight)
            return pickingUpTo ? [fitted, .large] : [fitted]
        }
        return [.fraction(0.72), .large]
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
        let wide = pose == .wide
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            if wide {
                HStack(spacing: Spacing.s12) {
                    Button {
                        withAnimation(swapAnimation) { pickingUpTo = false }
                    } label: {
                        CapsuleLabel(verbatim: welcome.actions.back, glyph: .chevronLeft16, size: .xs)
                    }
                    .buttonStyle(.borderedCapsule(.xs))

                    Text(verbatim: resolvedSeries?.title ?? tile.title)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                        .lineLimit(1)

                    Spacer(minLength: 0)
                }
            }

            if part == .watching {
                WelcomeUpToPanel(
                    welcome: welcome,
                    history: page?.history,
                    failed: historyFailed,
                    groundColor: groundColor,
                    framed: wide,
                    selectedSeason: $selectedSeason,
                    onRetry: retryHistory,
                    onPick: { submit(.upTo($0)) }
                )
            } else {
                seasonStopPanel(framed: wide)
            }
        }
    }

    /// In-place season grid for Watched shows with 6+ seasons: glass card over
    /// the backdrop on Wide, borderless directly on the tinted sheet on portrait.
    private func seasonStopPanel(framed: Bool) -> some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let stopSeasons = Array(offeredSeasons.dropLast())
        let columns = [GridItem(.adaptive(minimum: 88), spacing: Spacing.s8)]

        let content = VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: welcome.watched.question)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Text(verbatim: welcome.watched.seasonNote)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.65))
                    .fixedSize(horizontal: false, vertical: true)
            }

            LazyVGrid(columns: columns, spacing: Spacing.s8) {
                ForEach(stopSeasons, id: \.self) { season in
                    Button {
                        submit(.season(season))
                    } label: {
                        Text(verbatim: "Season \(season)")
                            .kitFont(.bodySm, weight: .medium)
                            .monospacedDigit()
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 40)
                            .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 10))
                            .overlay {
                                RoundedRectangle(cornerRadius: 10)
                                    .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                            }
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)

        return Group {
            if framed {
                content
                    .padding(Spacing.s16)
                    .background(.white.opacity(0.08), in: shape)
                    .overlay {
                        shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
                    }
            } else {
                content
            }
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
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                    answerButton(welcome.watching.answers.watchlist, glyph: .bookmark13, primary: true) {
                        submit(.watchlist)
                    }
                }
            }
        } else if part == .watching {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(verbatim: welcome.watching.question)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.8))
                // Prototype `.fmans.n3`: 3 even pills on Wide; 2 + 1 spanning on Closed & Tall.
                if pose == .wide {
                    HStack(spacing: Spacing.s8) {
                        upToAnswerButton
                        answerButton(welcome.watching.answers.started, glyph: .play16, primary: false, fullWidth: true) {
                            submit(.started)
                        }
                        answerButton(welcome.watching.answers.seenAll, glyph: .check16, primary: false, fullWidth: true) {
                            submit(.seenAll)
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
                        answerButton(welcome.watching.answers.seenAll, glyph: .check16, primary: false, fullWidth: true) {
                            submit(.seenAll)
                        }
                        .fixedSize(horizontal: false, vertical: true)
                    }
                }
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
                }
            }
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
