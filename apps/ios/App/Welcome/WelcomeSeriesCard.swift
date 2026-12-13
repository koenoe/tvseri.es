import Core
import SwiftUI

/// Native series focus card sheet for Watching ("I'm up to…", "Just started",
/// "Seen it all", or "Watchlist" for upcoming) and Watched ("All of it",
/// "Up to season n").
struct WelcomeSeriesCard: View {
    let part: SetupPart
    let tile: WelcomeTile
    let state: WelcomeState?
    let welcome: Welcome
    let onBackdrop: (String, String?) -> Void
    let onAnswer: (WelcomeAnswer, SeriesPage) async -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var page: SeriesPage?
    @State private var pickingUpTo = false
    @State private var selectedSeason = 1
    @State private var saving = false

    private var groundColor: Color {
        let hex = page?.series?.art.backdropColor ?? tile.backdropColor ?? ""
        return Color(ink: hex)
    }

    var body: some View {
        NavigationStack {
            ZStack {
                groundColor.ignoresSafeArea()
                ScrollView {
                    VStack(alignment: .leading, spacing: Spacing.s20) {
                        backdropHero
                        VStack(alignment: .leading, spacing: Spacing.s16) {
                            metadataSection
                            answersSection
                        }
                        .padding(.horizontal, Spacing.s20)
                        .padding(.bottom, Spacing.s32)
                    }
                }
                .scrollIndicators(.hidden)
                .ignoresSafeArea(edges: .top)
            }
            .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
            .toolbar {
                SheetClose { dismiss() }
            }
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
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

    // MARK: Hero

    private var backdropHero: some View {
        let backdrop = page?.series?.art.backdrop ?? ""
        return ZStack(alignment: .bottomLeading) {
            if !backdrop.isEmpty {
                Picture(backdrop, .hero)
                    .frame(height: 240)
                    .frame(maxWidth: .infinity)
                    .clipped()
            } else {
                Rectangle()
                    .fill(groundColor)
                    .frame(height: 160)
            }

            LinearGradient(
                stops: [
                    .init(color: .clear, location: 0.2),
                    .init(color: groundColor.opacity(0.85), location: 0.8),
                    .init(color: groundColor, location: 1),
                ],
                startPoint: .top,
                endPoint: .bottom
            )

            TitleArt(
                logo: page?.series?.art.logo ?? "",
                title: page?.series?.title ?? tile.title,
                variant: .card,
                box: CGSize(width: 260, height: 72)
            )
            .padding(.horizontal, Spacing.s20)
            .padding(.bottom, Spacing.s8)
        }
    }

    // MARK: Metadata

    @ViewBuilder
    private var metadataSection: some View {
        if let series = page?.series {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(spacing: Spacing.s8) {
                    if !series.facts.isEmpty {
                        Text(verbatim: series.facts.joined(separator: " · "))
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.75))
                            .lineLimit(2)
                    }
                    if let rating = series.imdb?.rating {
                        IconLine(.star13, size: 12, font: .meta, iconStyle: AnyShapeStyle(Color.star)) {
                            Text(verbatim: rating.value)
                                .kitFont(.meta, weight: .semibold)
                                .monospacedDigit()
                                .foregroundStyle(.white)
                        }
                    }
                }
                if !series.description.isEmpty {
                    Text(verbatim: series.description)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.8))
                        .lineLimit(4)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }

    // MARK: Answers

    @ViewBuilder
    private var answersSection: some View {
        if part == .watching {
            if pickingUpTo {
                upToPicker
            } else if let premiere = tile.premiere {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text(verbatim: Welcome.fill(welcome.watching.notOut, ["premiere": premiere]))
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize(horizontal: false, vertical: true)
                    FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                        answerButton(welcome.watching.answers.watchlist, glyph: .bookmark13, primary: true) {
                            await submit(.watchlist)
                        }
                        if state != nil {
                            answerButton(welcome.watching.answers.remove, glyph: .trash16, primary: false) {
                                await submit(.remove)
                            }
                        }
                    }
                }
            } else {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text(verbatim: welcome.watching.question)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white.opacity(0.8))
                    FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                        Button {
                            withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { pickingUpTo = true }
                        } label: {
                            CapsuleLabel(verbatim: welcome.watching.answers.upTo, glyph: .season13, size: .md)
                        }
                        .buttonStyle(.primaryCapsule(.md, leadingIcon: true))
                        .disabled(saving)

                        answerButton(welcome.watching.answers.started, glyph: .play16, primary: false) {
                            await submit(.started)
                        }
                        answerButton(welcome.watching.answers.seenAll, glyph: .check16, primary: false) {
                            await submit(.seenAll)
                        }
                        if state != nil {
                            answerButton(welcome.watching.answers.remove, glyph: .trash16, primary: false) {
                                await submit(.remove)
                            }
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
                    if state != nil {
                        answerButton(welcome.watching.answers.remove, glyph: .trash16, primary: false) {
                            await submit(.remove)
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

    // MARK: Inline Up-to Episode Picker

    @ViewBuilder
    private var upToPicker: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            HStack(spacing: Spacing.s8) {
                Button {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.22)) { pickingUpTo = false }
                } label: {
                    CapsuleLabel(verbatim: welcome.actions.back, glyph: .chevronLeft16, size: .xs)
                }
                .buttonStyle(.borderedCapsule(.xs))
                Spacer(minLength: 0)
            }

            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: welcome.watching.upTo.title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Text(verbatim: welcome.watching.upTo.body)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.65))
            }

            if let history = page?.history {
                let seasons = history.regularSeasons.filter { season in
                    season.episodes.contains(where: \.isAired)
                }
                let active = seasons.first { $0.seasonNumber == selectedSeason } ?? seasons.first

                if seasons.count > 1 {
                    ScrollView(.horizontal) {
                        SegmentedSwitch(
                            items: seasons.map { .init(id: String($0.seasonNumber), label: "Season \($0.seasonNumber)") },
                            selection: String(active?.seasonNumber ?? 1),
                            label: "Seasons"
                        ) { raw in
                            if let num = Int(raw) { selectedSeason = num }
                        }
                    }
                    .scrollIndicators(.hidden)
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
                                    groundColor: groundColor
                                )
                            }
                            .buttonStyle(.plain)
                            .disabled(!episode.isAired || saving)
                            .accessibilityLabel(Text(verbatim: "Up to \(episode.code) \(episode.title)"))
                        }
                    }
                }
            } else {
                ProgressView()
                    .tint(.white)
                    .padding(.vertical, Spacing.s16)
            }

            Text(verbatim: welcome.watching.datesLater)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
    }

    // MARK: Helpers

    private var offeredSeasons: [Int] {
        if let history = page?.history {
            return history.seasonsToOffer
        }
        return page?.series?.seasons.filter { $0.number > 0 }.map(\.number).sorted() ?? []
    }

    @ViewBuilder
    private func answerButton(
        _ title: String,
        glyph: Glyph?,
        primary: Bool,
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
            button.buttonStyle(.primaryCapsule(.md, leadingIcon: glyph != nil))
        } else {
            button.buttonStyle(.borderedCapsule(.md, leadingIcon: glyph != nil))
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
