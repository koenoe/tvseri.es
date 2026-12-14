import Core
import SwiftUI

/// Native series focus card sheet for Watching ("I'm up to…", "Just started",
/// "Seen it all", or "Watchlist" for upcoming) and Watched ("All of it",
/// "Up to season n").
///
/// Uses `EpisodeSheet`'s exact full-bleed `EpisodeBackdrop` inside
/// `.presentationBackground` so the backdrop fills the entire modal behind the
/// grabber and floating `SheetClose` button with zero nav-bar clipping or seams.
/// Opening "I'm up to…" smoothly swaps out the rich hero/synopsis block and
/// collapses the portrait still band so the episode picker fills the card.
struct WelcomeSeriesCard: View {
    let part: SetupPart
    let tile: WelcomeTile
    var currentState: WelcomeState? = nil
    let welcome: Welcome
    let onBackdrop: (String, String?) -> Void
    let onAnswer: (WelcomeAnswer, SeriesPage) async -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var page: SeriesPage?
    @State private var pickingUpTo = false
    @State private var selectedSeason = 1
    @State private var saving = false
    @State private var visibleHeight: CGFloat = 0

    private var resolvedSeries: Series? {
        if let series = page?.series { return series }
        let region = model.me?.region ?? Locale.appRegion
        return model.cached(.series(tile.seriesId, region: region))
    }

    private var groundColor: Color {
        let hex = resolvedSeries?.art.backdropColor ?? tile.backdropColor ?? ""
        return Color(ink: hex)
    }

    private var backdropPath: String {
        resolvedSeries?.art.backdrop ?? ""
    }

    var body: some View {
        let wide = pose == .wide
        let backdrop = EpisodeBackdrop(
            still: backdropPath,
            ink: groundColor
        )

        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    if !wide {
                        Spacer(minLength: pickingUpTo ? Spacing.s64 : 148)
                            .animation(swapAnimation, value: pickingUpTo)
                    } else {
                        Spacer(minLength: Spacing.s32)
                    }

                    cardStage
                        .frame(maxWidth: wide ? 560 : .infinity, alignment: .leading)
                }
                .padding(.horizontal, wide ? Spacing.s32 : Spacing.s20)
                .padding(.bottom, Spacing.s32)
                .frame(
                    maxWidth: .infinity,
                    minHeight: visibleHeight,
                    alignment: wide ? .bottomLeading : .topLeading
                )
            }
            .scrollEdgeEffectStyle(.soft, for: .top)
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
                visibleHeight = max(0, height)
            }
            .containerBackground(.clear, for: .navigation)
            .toolbar(removing: .title)
            .sheetChrome()
            .toolbar {
                SheetClose { dismiss() }
            }
        }
        .presentationDetents([.large])
        .presentationSizing(.page)
        .presentationDragIndicator(.visible)
        .presentationContentInteraction(.scrolls)
        .presentationBackground { backdrop }
        .task(id: tile.seriesId) {
            let region = model.me?.region ?? Locale.appRegion
            let created = SeriesPage(id: tile.seriesId, region: region, model: model)
            page = created
            await created.load()
            if let series = created.series {
                if !series.art.backdrop.isEmpty {
                    onBackdrop(series.art.backdrop, series.art.backdropColor)
                }
                if let first = created.history?.seasonsToOffer.first {
                    selectedSeason = first
                }
            }
        }
    }

    // MARK: Swappable Card Stage

    /// When "I'm up to…" opens, the rich block (logo, facts, synopsis, answer
    /// pills) folds away and the compact Back header + glass episode picker
    /// takes its place with a smooth rise/crossfade (`fmswap` in the design).
    private var cardStage: some View {
        ZStack(alignment: .topLeading) {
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
                .padding(.top, Spacing.s24)

            if let activeState = currentState ?? tile.state {
                currentStatePill(activeState)
                    .padding(.top, Spacing.s16)
            }
        }
    }

    private func currentStatePill(_ state: WelcomeState) -> some View {
        let glyph: Glyph = switch state.kind {
        case .watching: .play16
        case .watchlist: .bookmark13
        case .finished, .upToDate: .check13
        case .unknown: .check13
        }
        return HStack(spacing: Spacing.s6) {
            GlyphIcon(glyph: glyph, size: 12)
                .foregroundStyle(.white.opacity(0.75))
            Text(verbatim: state.label)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white.opacity(0.85))
        }
        .padding(.horizontal, Spacing.s12)
        .frame(height: 30)
        .background(.white.opacity(0.08), in: .capsule)
        .overlay {
            Capsule().strokeBorder(.white.opacity(0.12), lineWidth: 1)
        }
    }

    private var upToStage: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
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

            upToPanel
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
            if !facts.isEmpty || series.contentRating != nil || series.provider != nil {
                HeroMetaRow(
                    facts: facts,
                    rating: series.contentRating,
                    provider: series.provider
                )
                .padding(.top, metaTop)
            }
            if !series.description.isEmpty {
                Text(verbatim: series.description)
                    .kitFont(.synopsis)
                    .foregroundStyle(.white.opacity(pose == .wide ? 0.8 : 0.85))
                    .lineLimit(3)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, blockTop)
            }
            if let imdb = series.imdb, imdb.rating != nil {
                IMDbRating(imdb: Series.IMDb(rating: imdb.rating, url: nil))
                    .padding(.top, blockTop)
            }
        }
    }

    // MARK: Answers

    @ViewBuilder
    private var answersSection: some View {
        if part == .watching {
            if let premiere = tile.premiere {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text(verbatim: Welcome.fill(welcome.watching.notOut, ["premiere": premiere]))
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize(horizontal: false, vertical: true)
                    FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                        answerButton(welcome.watching.answers.watchlist, glyph: .bookmark13, primary: true) {
                            await submit(.watchlist)
                        }
                    }
                }
            } else {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text(verbatim: welcome.watching.question)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white.opacity(0.8))
                    // Prototype `.fmans.n3`: 3 even pills on Wide; 2 + 1 spanning on Closed & Tall.
                    if pose == .wide {
                        HStack(spacing: Spacing.s8) {
                            upToAnswerButton
                            answerButton(welcome.watching.answers.started, glyph: .play16, primary: false, fullWidth: true) {
                                await submit(.started)
                            }
                            answerButton(welcome.watching.answers.seenAll, glyph: .check16, primary: false, fullWidth: true) {
                                await submit(.seenAll)
                            }
                        }
                        .fixedSize(horizontal: false, vertical: true)
                    } else {
                        VStack(spacing: Spacing.s8) {
                            HStack(spacing: Spacing.s8) {
                                upToAnswerButton
                                answerButton(welcome.watching.answers.started, glyph: .play16, primary: false, fullWidth: true) {
                                    await submit(.started)
                                }
                            }
                            .fixedSize(horizontal: false, vertical: true)
                            answerButton(welcome.watching.answers.seenAll, glyph: .check16, primary: false, fullWidth: true) {
                                await submit(.seenAll)
                            }
                            .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                }
            }
        } else {
            let seasons = offeredSeasons
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(verbatim: welcome.watched.question)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.8))
                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                    answerButton(welcome.watched.allOfIt, glyph: .check16, primary: true) {
                        await submit(.seenAll)
                    }
                    ForEach(seasons.dropLast(), id: \.self) { season in
                        let label = Welcome.fill(welcome.watched.upToSeason, ["n": String(season)])
                        answerButton(label, glyph: nil, primary: false) {
                            await submit(.season(season))
                        }
                    }
                }
                Text(verbatim: welcome.watched.seasonNote)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    // MARK: Inline Up-to Episode Picker Panel

    private var upToPanel: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let chipGround = groundColor.mix(with: .black, by: 0.3, in: .device)

        return VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: welcome.watching.upTo.title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Text(verbatim: welcome.watching.upTo.body)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.65))
                    .fixedSize(horizontal: false, vertical: true)
            }

            if let history = page?.history {
                let seasons = history.regularSeasons.filter { season in
                    season.episodes.contains(where: \.isAired)
                }
                let active = seasons.first { $0.seasonNumber == selectedSeason } ?? seasons.first

                if seasons.count > 1 {
                    seasonTabs(seasons, activeNumber: active?.seasonNumber ?? 1)
                }

                if let active {
                    let columns = [GridItem(.adaptive(minimum: 58), spacing: Spacing.s8)]
                    LazyVGrid(columns: columns, spacing: Spacing.s12) {
                        ForEach(active.episodes) { episode in
                            let ref = Episode.Ref(seasonNumber: active.seasonNumber, episodeNumber: episode.episodeNumber)
                            let baseState = MarkChip.State.from(episode, isNextUp: false)
                            Button {
                                Task { await submit(.upTo(ref)) }
                            } label: {
                                MarkChip(
                                    label: MarkChip.episodeLabel(episode.episodeNumber),
                                    state: baseState == .next ? .open : baseState,
                                    overlay: nil,
                                    groundColor: chipGround
                                )
                            }
                            .buttonStyle(.plain)
                            .disabled(!episode.isAired || saving)
                            .accessibilityLabel(Text(verbatim: "Up to \(episode.code) \(episode.title)"))
                        }
                    }
                    .id(active.seasonNumber)
                    .transition(.opacity)
                    .animation(reduceMotion ? nil : .easeOut(duration: 0.18), value: active.seasonNumber)
                }
            } else {
                ProgressView()
                    .tint(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, Spacing.s16)
            }

            Text(verbatim: welcome.watching.datesLater)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
        .padding(Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.08), in: shape)
        .overlay {
            shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
    }

    private func seasonTabs(_ seasons: [SeriesHistory.SeasonGroup], activeNumber: Int) -> some View {
        ScrollView(.horizontal) {
            HStack(spacing: Spacing.s4) {
                ForEach(seasons) { season in
                    let selected = season.seasonNumber == activeNumber
                    let dotColor: Color = if season.allAiredWatched {
                        .white
                    } else if season.watchedCount > 0 {
                        .white.opacity(0.6)
                    } else {
                        .white.opacity(0.25)
                    }
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) {
                            selectedSeason = season.seasonNumber
                        }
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
        .scrollBounceBehavior(.basedOnSize)
    }

    // MARK: Helpers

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
        .disabled(saving)
    }

    @ViewBuilder
    private func answerButton(
        _ title: String,
        glyph: Glyph?,
        primary: Bool,
        fullWidth: Bool = false,
        action: @escaping () async -> Void
    ) -> some View {
        let button = Button {
            Task { await action() }
        } label: {
            if let glyph {
                CapsuleLabel(verbatim: title, glyph: glyph, size: .md)
            } else {
                Text(verbatim: title)
            }
        }
        .disabled(saving)

        if primary {
            button.buttonStyle(.primaryCapsule(.md, leadingIcon: glyph != nil, fullWidth: fullWidth))
        } else {
            button.buttonStyle(.borderedCapsule(.md, leadingIcon: glyph != nil, fullWidth: fullWidth))
        }
    }

    private func submit(_ answer: WelcomeAnswer) async {
        guard let page, !saving else { return }
        saving = true
        await onAnswer(answer, page)
        saving = false
        dismiss()
    }
}
