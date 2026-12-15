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
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var page: SeriesPage?
    @State private var pickingUpTo = false
    @State private var selectedSeason = 1
    @State private var historyFailed = false
    @State private var visibleHeight: CGFloat = 0

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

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
        NavigationStack {
            ScrollView {
                cardStage
                    .frame(maxWidth: isRegular ? 640 : .infinity, alignment: .bottomLeading)
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, Spacing.s16)
                    .padding(.bottom, Spacing.s24)
                    .frame(maxWidth: .infinity, minHeight: visibleHeight, alignment: .bottomLeading)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
                visibleHeight = max(0, height)
            }
            .containerBackground(.clear, for: .navigation)
            .sheetChrome()
            .toolbar {
                SheetClose { dismiss() }
            }
        }
        .presentationDetents([.custom(WelcomeCardDetent.self)])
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

    private var richStage: some View {
        let compact = !isRegular
        let titleBox = compact ? CGSize(width: 240, height: 60) : CGSize(width: 300, height: 74)
        let metaTop = compact ? Spacing.s16 : Spacing.s24
        let blockTop = Spacing.s20

        return VStack(alignment: .leading, spacing: 0) {
            TitleArt(
                logo: resolvedSeries?.art.logo ?? "",
                title: resolvedSeries?.title ?? tile.title,
                variant: .hero,
                box: titleBox,
                lines: isRegular ? 2 : 1
            )
            .accessibilityAddTraits(.isHeader)

            metadataSection(metaTop: metaTop, blockTop: blockTop)

            answersSection
                .padding(.top, blockTop)
        }
    }

    /// Full-bleed backdrop dissolve on regular-width `.page` sheets (Duo Open
    /// portrait and landscape), and fitted height on compact-width sheets
    /// (iPhone / Duo Closed) so the art reaches cleanly into the title.
    private func heroHeight(for sheetHeight: CGFloat) -> CGFloat {
        if isRegular {
            return max(sheetHeight, 520)
        }
        return min(sheetHeight * 0.58, 360)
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
                .frame(minWidth: 44, minHeight: 44, alignment: .leading)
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
        let columnCount = isRegular ? 4 : 3
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s8), count: columnCount)
        let rowCount = max(1, (stopSeasons.count + columnCount - 1) / columnCount)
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
                        .frame(height: 44)
                        .background(.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 10))
                        .overlay {
                            RoundedRectangle(cornerRadius: 10)
                                .strokeBorder(.white.opacity(0.14), lineWidth: 1)
                        }
                        .contentShape(.rect)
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

            if rowCount <= 4 {
                grid
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                ScrollView {
                    grid
                }
                .scrollIndicators(.hidden)
                .frame(height: 208)
            }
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
                    .foregroundStyle(.white.opacity(isRegular ? 0.8 : 0.85))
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
                }
            }
        } else if part == .watching {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(verbatim: welcome.watching.question)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.8))
                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                    upToAnswerButton
                    answerButton(welcome.watching.answers.started, glyph: .play16, primary: false) {
                        submit(.started)
                    }
                    answerButton(welcome.watching.answers.seenAll, glyph: .check16, primary: false) {
                        submit(.seenAll)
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
                .fixedSize(horizontal: true, vertical: false)
        }
        .buttonStyle(.primaryCapsule(.md, leadingIcon: true, fullWidth: false))
    }

    @ViewBuilder
    private func answerButton(
        _ title: String,
        glyph: Glyph?,
        primary: Bool,
        action: @escaping () -> Void
    ) -> some View {
        let button = Button(action: action) {
            if let glyph {
                CapsuleLabel(verbatim: title, glyph: glyph, size: .md)
                    .fixedSize(horizontal: true, vertical: false)
            } else {
                Text(verbatim: title)
                    .fixedSize(horizontal: true, vertical: false)
            }
        }

        if primary {
            button.buttonStyle(.primaryCapsule(.md, leadingIcon: glyph != nil, fullWidth: false))
        } else {
            button.buttonStyle(.borderedCapsule(.md, leadingIcon: glyph != nil, fullWidth: false))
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

/// Static custom detent so `presentationDetents` never mutates across Duo
/// rotation or fold/unfold (mutating detent sets on a `.page` sheet triggers
/// a UIKit sheet layout deadlock on orientation change).
private struct WelcomeCardDetent: CustomPresentationDetent {
    static func height(in context: Context) -> CGFloat? {
        if context.horizontalSizeClass == .regular {
            return nil
        }
        return min(620, context.maxDetentValue)
    }
}
