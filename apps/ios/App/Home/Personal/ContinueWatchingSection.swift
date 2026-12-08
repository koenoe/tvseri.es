import Artwork
import Core
import SwiftUI

/// Signed-in top slot right under the Spotlight: matches web's `ContinueWatching.tsx`,
/// `UpNextCard.tsx`, `UpNextBar.tsx`, `UpNextArt.tsx`, `InProgressLane.tsx`, and
/// `InProgressRow.tsx`:
/// - **Get started** (new accounts with < 3 steps done), or
/// - **Continue watching**:
///   - Full-bleed `UpNextCard` (`360 pt` phone / `>= 420 pt` wide, rounded-12, `1 pt white/10` rim)
///     with backdrop filling the whole card, `rgb(22 27 29)` web shades, floating top-left
///     `Last watched …` glass pill + top-right `⋯` menu circle, `TitleArt` + meta facts
///     (runtime, episodes & time left) + inset dark-glass `UpNextBar` (`S02E05` badge +
///     episode title + white progress bar beside `4 of 8 watched · 4 to watch`)
///   - **In progress** lane (`white/5`, `r12`, `• In progress` + count badge): `48×72` poster,
///     title + `N to go` on row 1, 6 pt segment bar on row 2, `S02E02` code pill + time-to-finish
///     fact on row 3, trailing `⋯` menu circle
///   - Bordered `Your profile · N in progress` capsule (header on tall/wide, under lane closed)
struct ContinueWatchingSection: View {
    let getStarted: HomeMe.GetStarted?
    let continueWatching: HomeMe.ContinueWatching?
    var onOpenYou: (YouSection) -> Void = { _ in }
    var onOpenRemote: (HomeMe.ContinueItem, CGRect) -> Void = { _, _ in }
    var onOpenHistory: (HomeMe.ContinueItem) -> Void = { _ in }

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    var body: some View {
        if let getStarted {
            getStartedSection(getStarted)
        } else if let continueWatching, let head = continueWatching.items.first {
            continueSection(head: head, data: continueWatching)
        }
    }

    // MARK: - Get started (web `GetStarted.tsx` + `GetStartedStep.tsx`)

    private func getStartedSection(_ data: HomeMe.GetStarted) -> some View {
        VStack(alignment: .leading, spacing: Spacing.headGap) {
            HStack(spacing: Spacing.s12) {
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 8, height: 8)
                Text("Get started")
                    .kitFont(kitWide ? .title1 : .title2)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(data.count)
                    .kitFont(.caption, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.horizontal, Spacing.s8)
                    .frame(height: 22)
                    .background(.white.opacity(0.1), in: .capsule)
                Rectangle()
                    .fill(.white.opacity(0.1))
                    .frame(height: 1)
            }

            let columns = kitWide
                ? Array(repeating: GridItem(.flexible(), spacing: Spacing.s16, alignment: .top), count: 3)
                : [GridItem(.flexible())]
            LazyVGrid(columns: columns, spacing: Spacing.s12) {
                ForEach(data.steps) { step in
                    Button {
                        switch step.kind {
                        case .services: onOpenYou(.overview)
                        case .alreadySeen: onOpenYou(.library)
                        case .history: onOpenYou(.history)
                        case .unknown: onOpenYou(.overview)
                        }
                    } label: {
                        VStack(alignment: .leading, spacing: Spacing.s12) {
                            ZStack {
                                Circle()
                                    .fill(step.done ? Color.white : Color.white.opacity(0.1))
                                if step.done {
                                    Image(systemName: "checkmark")
                                        .font(.system(size: 13, weight: .bold))
                                        .foregroundStyle(Color.ink)
                                } else {
                                    Text("\(step.number)")
                                        .kitFont(.bodySm, weight: .semibold)
                                        .monospacedDigit()
                                        .foregroundStyle(.white)
                                }
                            }
                            .frame(width: 32, height: 32)

                            VStack(alignment: .leading, spacing: Spacing.s6) {
                                Text(step.title)
                                    .kitFont(.title3)
                                    .foregroundStyle(step.done ? .white.opacity(0.65) : .white)
                                Text(step.body)
                                    .kitFont(.bodySm)
                                    .foregroundStyle(.white.opacity(step.done ? 0.6 : 0.8))
                                    .fixedSize(horizontal: false, vertical: true)
                            }
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        .padding(Spacing.s20)
                        .background(.black.opacity(0.22), in: RoundedRectangle(cornerRadius: 16))
                        .overlay {
                            RoundedRectangle(cornerRadius: 16)
                                .strokeBorder(.white.opacity(step.done ? 0.05 : 0.1), lineWidth: 1)
                        }
                    }
                    .buttonStyle(TileButton())
                }
            }
        }
        .padding(.horizontal, Spacing.page)
    }

    // MARK: - Continue watching (Up next + In progress lane)

    private func continueSection(head: HomeMe.ContinueItem, data: HomeMe.ContinueWatching) -> some View {
        let rest = Array(data.items.dropFirst().prefix(kitWide ? 3 : 1))
        return VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : 22) {
            if pose == .closed {
                SectionHeader(verbatim: "Continue watching", style: .row)
                    .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                // Align "Your profile · N in progress" on the "Continue watching"
                // header line when wide enough; fall back gracefully at large text sizes.
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .center, spacing: Spacing.s16) {
                        Text(verbatim: "Continue watching")
                            .kitFont(.title2)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                            .accessibilityAddTraits(.isHeader)
                        Spacer(minLength: Spacing.s8)
                        profileLink()
                            .fixedSize(horizontal: true, vertical: false)
                    }

                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        SectionHeader(verbatim: "Continue watching", style: .row)
                        profileLink()
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }

            if kitWide && !rest.isEmpty {
                HStack(alignment: .top, spacing: Spacing.foldGap) {
                    upNextCard(head, stretchToRow: true)
                        .frame(width: leadingPane)
                        .frame(maxHeight: .infinity, alignment: .top)
                    inProgressLane(count: data.count, rows: rest)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                }
                .fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    upNextCard(head)
                    if !rest.isEmpty {
                        inProgressLane(count: data.count, rows: rest)
                    }
                    if pose == .closed {
                        profileLink(count: rest.isEmpty ? nil : data.count)
                    }
                }
            }
        }
        .padding(.horizontal, Spacing.page)
    }

    // MARK: - Full-bleed UpNextCard (matching web `UpNextCard.tsx` + `UpNextBar.tsx` + `BAR_GLASS`)

    private static let cardGlassSpace = "tvseries.upNext.cardGlass"

    private func upNextCard(_ item: HomeMe.ContinueItem, stretchToRow: Bool = false) -> some View {
        let route = SeriesRoute(
            id: item.seriesId,
            source: "continue-watching",
            color: item.backdropColor,
            season: item.season,
            episode: item.episode
        )
        let shape = RoundedRectangle(cornerRadius: 12)
        let toWatch = item.toWatch
        let watchedRatio = item.totalCount > 0 ? min(1, Double(item.seasonDone) / Double(item.totalCount)) : 0
        let cardHeight: CGFloat = kitWide ? 420 : 360

        return GeometryReader { cardProxy in
            let cardSize = cardProxy.size

            ZStack(alignment: .top) {
                NavigationLink(value: route) {
                    ZStack(alignment: .bottomLeading) {
                        // Full-bleed backdrop + web `UpNextArt.tsx` shades
                        upNextBackdrop(item: item, size: cardSize)

                        // Bottom body (`UP_NEXT_BODY`): TitleArt + ownerFacts + frosted BAR_GLASS bar
                        VStack(alignment: .leading, spacing: kitWide ? Spacing.s20 : Spacing.s12) {
                            TitleArt(
                                logo: item.logo,
                                title: item.title,
                                variant: .hero,
                                box: CGSize(width: kitWide ? 280 : 200, height: kitWide ? 84 : 64),
                                lines: 2
                            )

                            // Meta facts line (`upNextCopy.ts:ownerFacts`)
                            ownerFactsRow(item: item)

                            // Inset web `BAR_GLASS` (`bg-white/[0.03] backdrop-blur-[12px]` + inner sheen)
                            upNextBar(item: item, toWatch: toWatch, progress: watchedRatio, cardSize: cardSize)
                        }
                        .padding(kitWide ? Spacing.s24 + Spacing.s4 : Spacing.s16)
                    }
                    .frame(width: cardSize.width, height: cardSize.height)
                    .background(Color(.groundDeep))
                    .clipShape(shape)
                    .overlay {
                        // Web `CardRim`: crisp 1 pt white/10 outer rim
                        shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
                    }
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)
                .seriesContextMenu(
                    for: route.id,
                    context: .continueWatching(
                        title: item.title,
                        nextCode: item.code,
                        nextTitle: item.episodeTitle,
                        onOpenRemote: { onOpenRemote(item, .zero) },
                        onOpenHistory: { onOpenHistory(item) }
                    ),
                    in: shape
                )

                // Floating top bar (`UP_NEXT_TOP`): frosted GlassPill + uniform Liquid Glass ⋯ circle
                HStack(alignment: .center, spacing: Spacing.s8) {
                    topLeftPill(item: item, cardSize: cardSize)
                    Spacer(minLength: 0)
                    MoreCircleButton(accessibilityLabel: "More actions for \(item.title)") { frame in
                        onOpenRemote(item, frame)
                    }
                }
                .padding(.horizontal, kitWide ? Spacing.s16 : Spacing.s12)
                .padding(.top, kitWide ? Spacing.s16 : Spacing.s12)
            }
            .coordinateSpace(.named(Self.cardGlassSpace))
        }
        .frame(maxWidth: .infinity)
        .frame(minHeight: cardHeight, idealHeight: cardHeight, maxHeight: stretchToRow ? .infinity : cardHeight)
        .shadow(color: .black.opacity(0.18), radius: 14, y: 6)
    }

    /// Web's `ownerFacts(item, now)` (`upNextCopy.ts:136-154`).
    private func ownerFactsRow(item: HomeMe.ContinueItem) -> some View {
        let quiet = !item.isLatest && !item.seasonFinale
        return FlowLayout(spacing: Spacing.s12, lineSpacing: Spacing.s4) {
            if quiet, !item.airDate.isEmpty, let monthYear = WatchDateCalendar.formatMonthYear(item.airDate) {
                MetaItem(text: "Aired \(monthYear)", glyph: .calendar13)
            }
            if item.runtime > 0 {
                MetaItem(text: DurationFormat.minutes(item.runtime), glyph: .clock13)
            }
            if item.isLatest {
                MetaItem(text: "Latest episode", glyph: .trending13, color: .white)
            }
            if item.seasonFinale {
                MetaItem(text: "Season finale", glyph: .star13, color: .cyan)
            }
            if let next = item.nextToAir,
               next.season == item.season,
               let days = RelativeDate.daysTo(airDate: next.airDate, now: .now),
               days > 0,
               let formatted = WatchDateCalendar.formatAirWeekdayDate(next.airDate) {
                MetaItem(text: "Next \(formatted)", glyph: .calendar13)
            } else if item.nextToAir == nil, item.nextSeasonTba {
                MetaItem(text: "Next season TBA", glyph: .calendar13)
            }
            if quiet, item.toWatch > 1 {
                let leftText: String = if let mins = item.timeLeftMinutes, mins > 0 {
                    "\(item.toWatch) left · \(DurationFormat.minutes(mins))"
                } else {
                    "\(item.toWatch) left"
                }
                MetaItem(text: leftText, glyph: .season13)
            }
        }
    }

    @ViewBuilder
    private func topLeftPill(item: HomeMe.ContinueItem, cardSize: CGSize) -> some View {
        if let allOut = item.allOutOn, RelativeDate.daysTo(airDate: allOut, now: .now) == 0 {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .binge13, size: 12)
                    .foregroundStyle(Color.cyan)
                Text("All \(item.totalCount) out today")
                    .kitFont(.caption, weight: .semibold)
                    .foregroundStyle(Color.cyan)
                    .lineLimit(1)
            }
            .padding(.leading, 10)
            .padding(.trailing, 12)
            .frame(height: kitWide ? 32 : 28)
            .background {
                Capsule()
                    .fill(Color.cyan.opacity(0.16))
                    .overlay { Capsule().strokeBorder(Color.cyan.opacity(0.32), lineWidth: 0.75) }
            }
        } else if let lastMs = item.lastWatchedAt, let lastCode = item.lastWatchedCode, !lastCode.isEmpty {
            let when = RelativeDate.when(Date(timeIntervalSince1970: lastMs / 1000), now: .now, capital: false)
            HStack(spacing: Spacing.s6) {
                Image(systemName: "clock.arrow.circlepath")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(.white.opacity(0.8))
                Text("Last watched \(lastCode) \(when)")
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white.opacity(0.85))
                    .lineLimit(1)
            }
            .padding(.leading, 10)
            .padding(.trailing, 12)
            .frame(height: kitWide ? 32 : 28)
            .background {
                cardFrostedGlass(
                    shape: Capsule(),
                    tintOpacity: 0.06,
                    item: item,
                    cardSize: cardSize
                )
            }
        }
    }

    private func upNextBackdrop(item: HomeMe.ContinueItem, size: CGSize) -> some View {
        ZStack {
            if !item.backdrop.isEmpty {
                Picture(item.backdrop, .hero, slot: .card)
            } else if !item.poster.isEmpty {
                Picture(item.poster, .hero, slot: .card)
            } else {
                Color(ink: item.backdropColor)
            }
        }
        .frame(width: size.width, height: size.height)
        .clipped()
        .overlay {
            if kitWide {
                ZStack {
                    LinearGradient(
                        stops: [
                            .init(color: Color.ink.opacity(0.7), location: 0),
                            .init(color: Color.ink.opacity(0.28), location: 0.5),
                            .init(color: .clear, location: 1),
                        ],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                    RadialGradient(
                        stops: [
                            .init(color: .clear, location: 0),
                            .init(color: Color.ink.opacity(0.7), location: 1),
                        ],
                        center: .center,
                        startRadius: 80,
                        endRadius: max(size.width, size.height) * 0.65
                    )
                }
            } else {
                // Web `PHONE_SHADE`: rgb(22 27 29) 0% -> 0.5 at 45% -> 0 at 100%
                LinearGradient(
                    stops: [
                        .init(color: Color.ink, location: 0),
                        .init(color: Color.ink.opacity(0.5), location: 0.45),
                        .init(color: .clear, location: 1),
                    ],
                    startPoint: .bottom,
                    endPoint: .top
                )
            }
        }
    }

    /// True Safari-parity `GLASS` / `BAR_GLASS` (`backdrop-blur-[12px] bg-white/[0.03]`
    /// + inner top sheen `inset 0 7px 14px white/0.03`, `inset 0 0.5px white/0.12`,
    /// zero muddy UIKit `.ultraThinMaterial` tinting).
    private func cardFrostedGlass<S: InsettableShape>(
        shape: S,
        tintOpacity: Double,
        item: HomeMe.ContinueItem,
        cardSize: CGSize
    ) -> some View {
        Group {
            if reduceTransparency {
                shape.fill(Color(.groundDeep).opacity(0.92))
            } else {
                GeometryReader { proxy in
                    let local = proxy.frame(in: .named(Self.cardGlassSpace))
                    upNextBackdrop(item: item, size: cardSize)
                        .blur(radius: 12, opaque: true)
                        .offset(x: -local.minX, y: -local.minY)
                }
                .drawingGroup(opaque: true)
                .overlay(shape.fill(.white.opacity(tintOpacity)))
                .overlay {
                    // Web `GLASS` top inner sheen (`inset 0 7px 14px white/0.03`)
                    shape.fill(
                        LinearGradient(
                            stops: [
                                .init(color: .white.opacity(0.06), location: 0),
                                .init(color: .clear, location: 0.35),
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
                }
            }
        }
        .clipShape(shape)
        .overlay {
            // Web `GLASS` crisp top specular edge (`inset 0 0.25px white/0.12`, `0.5px white/0.06`)
            shape.strokeBorder(
                LinearGradient(
                    stops: [
                        .init(color: .white.opacity(0.16), location: 0),
                        .init(color: .white.opacity(0.06), location: 0.5),
                        .init(color: .white.opacity(0.04), location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                ),
                lineWidth: 0.75
            )
        }
        .shadow(color: .black.opacity(0.22), radius: 10, y: 6)
        .allowsHitTesting(false)
    }

    private func upNextBar(
        item: HomeMe.ContinueItem,
        toWatch: Int,
        progress: Double,
        cardSize: CGSize
    ) -> some View {
        let barShape = RoundedRectangle(cornerRadius: 12)
        let episodeDisplayTitle = item.episodeTitle.isEmpty ? item.title : item.episodeTitle
        let airedShare = min(1, max(0, item.airedPercent / 100))
        let airing = item.airedPercent < 100
        let countLabel = item.seasonDone > item.watchedCount
            ? "\(item.seasonDone) of \(item.totalCount) done"
            : "\(item.watchedCount) of \(item.totalCount) watched"

        return VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: Spacing.s12 - Spacing.s2) {
                Text(item.code)
                    .kitFont(.caption, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .padding(.horizontal, Spacing.s8)
                    .frame(height: 22)
                    .background(.white.opacity(0.12), in: RoundedRectangle(cornerRadius: 6))
                Text(episodeDisplayTitle)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Spacer(minLength: 0)
            }

            ViewThatFits(in: .horizontal) {
                HStack(spacing: Spacing.s16) {
                    upNextProgressBar(airing: airing, airedShare: airedShare, progress: progress)
                        .frame(minWidth: 72)

                    upNextCountRow(countLabel: countLabel, toWatch: toWatch)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }

                VStack(alignment: .leading, spacing: Spacing.s6) {
                    upNextProgressBar(airing: airing, airedShare: airedShare, progress: progress)
                    upNextCountRow(countLabel: countLabel, toWatch: toWatch)
                }
            }
        }
        .padding(kitWide ? Spacing.s20 : 14)
        .background {
            cardFrostedGlass(
                shape: barShape,
                tintOpacity: 0.03,
                item: item,
                cardSize: cardSize
            )
        }
    }

    private func upNextProgressBar(airing: Bool, airedShare: Double, progress: Double) -> some View {
        GeometryReader { proxy in
            let w = proxy.size.width
            ZStack(alignment: .leading) {
                Capsule()
                    .fill(.white.opacity(0.12))
                    .frame(height: 4)
                if airing {
                    Capsule()
                        .fill(.white.opacity(0.3))
                        .frame(width: w * airedShare, height: 4)
                }
                Capsule()
                    .fill(.white)
                    .frame(width: w * progress, height: 4)
                if airing {
                    RoundedRectangle(cornerRadius: 1)
                        .fill(.white.opacity(0.7))
                        .frame(width: 2, height: 10)
                        .offset(x: max(0, w * airedShare - 1))
                }
            }
            .frame(maxHeight: .infinity)
        }
        .frame(height: 10)
    }

    private func upNextCountRow(countLabel: String, toWatch: Int) -> some View {
        HStack(spacing: 0) {
            Text(countLabel)
                .kitFont(.meta, weight: .semibold)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.85))
            if toWatch > 0 {
                Text(" · \(toWatch) to watch")
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
    }

    // MARK: - In progress lane (matching web `HOME_LANE` `BAR_GLASS` + `InProgressRow.tsx`)

    private func inProgressLane(count: Int, rows: [HomeMe.ContinueItem]) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: 10) {
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 8, height: 8)
                Text("In progress")
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Text("\(count)")
                    .kitFont(.caption, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.horizontal, Spacing.s8)
                    .frame(height: 22)
                    .background(.white.opacity(0.1), in: .capsule)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 2)
            .padding(.top, 2)
            .padding(.bottom, 6)

            VStack(spacing: 0) {
                ForEach(Array(rows.enumerated()), id: \.element.id) { index, item in
                    if index > 0 {
                        Rectangle()
                            .fill(.white.opacity(0.08))
                            .frame(height: 1)
                    }
                    inProgressRow(item)
                        .padding(.vertical, kitWide ? 14 : 12)
                }
            }
        }
        .padding(kitWide ? 18 : Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .background {
            // Web `HOME_LANE` (`BAR_GLASS` surface: `bg-white/[0.03]` + inner top sheen + rim)
            shape.fill(.white.opacity(0.03))
                .overlay {
                    shape.fill(
                        LinearGradient(
                            stops: [
                                .init(color: .white.opacity(0.05), location: 0),
                                .init(color: .clear, location: 0.35),
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
                }
                .overlay {
                    shape.strokeBorder(
                        LinearGradient(
                            stops: [
                                .init(color: .white.opacity(0.14), location: 0),
                                .init(color: .white.opacity(0.06), location: 0.5),
                                .init(color: .white.opacity(0.04), location: 1),
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        ),
                        lineWidth: 0.75
                    )
                }
        }
        .shadow(color: .black.opacity(0.16), radius: 12, y: 6)
    }

    private func inProgressRow(_ item: HomeMe.ContinueItem) -> some View {
        let route = SeriesRoute(id: item.seriesId, source: "in-progress", color: item.backdropColor, season: item.season)
        let toGo = item.toWatch

        return HStack(alignment: .center, spacing: Spacing.s16) {
            NavigationLink(value: route) {
                HStack(alignment: .center, spacing: Spacing.s16) {
                    Picture(item.poster, .poster, radius: 6, title: item.title)
                        .frame(width: 48, height: 72)
                        .shadow(color: .black.opacity(0.55), radius: 8, y: 6)

                    VStack(alignment: .leading, spacing: 6) {
                        // Row 1: Title + "4 to go" right-aligned
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text(item.title)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)
                            Spacer(minLength: 0)
                            if toGo > 0 {
                                Text("\(toGo) to go")
                                    .kitFont(.caption)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.6))
                                    .lineLimit(1)
                            }
                        }

                        // Row 2: 6 pt segment bar right under title (uses seasonWatched like web)
                        segmentBar(done: item.watchedCount, total: item.totalCount)

                        // Row 3: S02E02 code badge + drip fact OR time to finish (10 pt under segments)
                        HStack(spacing: 10) {
                            Text(item.code)
                                .kitFont(.caption, weight: .semibold)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.9))
                                .padding(.horizontal, Spacing.s6)
                                .frame(height: 22)
                                .background(.white.opacity(0.1), in: RoundedRectangle(cornerRadius: 6))

                            if let drip = item.dripFact, !drip.isEmpty {
                                HStack(spacing: Spacing.s4) {
                                    GlyphIcon(glyph: .binge13, size: 12)
                                        .foregroundStyle(.white.opacity(0.6))
                                    Text(drip)
                                        .kitFont(.meta)
                                        .monospacedDigit()
                                        .foregroundStyle(.white.opacity(0.6))
                                        .lineLimit(1)
                                }
                            } else if let finishMinutes = item.timeLeftMinutes, finishMinutes > 0 {
                                HStack(spacing: Spacing.s4) {
                                    GlyphIcon(glyph: .clock13, size: 12)
                                        .foregroundStyle(.white.opacity(0.6))
                                    let suffix = kitWide ? " to finish the season" : " to finish"
                                    Text("\(DurationFormat.minutes(finishMinutes))\(suffix)")
                                        .kitFont(.meta)
                                        .monospacedDigit()
                                        .foregroundStyle(.white.opacity(0.6))
                                        .lineLimit(1)
                                }
                            } else if !item.episodeTitle.isEmpty {
                                Text(item.episodeTitle)
                                    .kitFont(.meta)
                                    .foregroundStyle(.white.opacity(0.6))
                                    .lineLimit(1)
                            }
                            Spacer(minLength: 0)
                        }
                        .padding(.top, Spacing.s4)
                    }
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .seriesZoomSource(route)
            .seriesContextMenu(
                for: route.id,
                context: .continueWatching(
                    title: item.title,
                    nextCode: item.code,
                    nextTitle: item.episodeTitle,
                    onOpenRemote: { onOpenRemote(item, .zero) },
                    onOpenHistory: { onOpenHistory(item) }
                ),
                in: RoundedRectangle(cornerRadius: 8)
            )

            MoreCircleButton(accessibilityLabel: "More actions for \(item.title)") { frame in
                onOpenRemote(item, frame)
            }
        }
    }

    private func profileLink(count: Int? = nil) -> some View {
        Button {
            onOpenYou(.overview)
        } label: {
            ContinueWatchingProfileLabel(count: count)
        }
        .buttonStyle(.borderedCapsule(.sm))
    }

    @ViewBuilder
    private func segmentBar(done: Int, total: Int) -> some View {
        if total > 0 && total <= 30 {
            HStack(spacing: 4) {
                ForEach(0..<total, id: \.self) { index in
                    Capsule()
                        .fill(index < done ? Color.white : Color.white.opacity(0.14))
                        .frame(height: 6)
                }
            }
        } else {
            let ratio = total > 0 ? min(1, Double(done) / Double(total)) : 0
            GeometryReader { proxy in
                ZStack(alignment: .leading) {
                    Capsule().fill(.white.opacity(0.14))
                    Capsule()
                        .fill(.white)
                        .frame(width: proxy.size.width * ratio)
                }
            }
            .frame(height: 6)
        }
    }
}

/// Bespoke skeleton for Continue Watching matching web `ContinueGhost.tsx` +
/// `UpNextCardGhost.tsx`: real section title, full-bleed dark card with no
/// dashed poster frame, inset progress bar ghost, and `In progress` lane.
struct ContinueWatchingGhost: View {
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    var body: some View {
        let rows = kitWide ? 3 : 1
        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : 22) {
            if pose == .closed {
                Text(verbatim: "Continue watching")
                    .kitFont(.title2)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
                    .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .center, spacing: Spacing.s16) {
                        Text(verbatim: "Continue watching")
                            .kitFont(.title2)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                            .accessibilityAddTraits(.isHeader)
                        Spacer(minLength: Spacing.s8)
                        ContinueWatchingProfileGhost(showCount: false)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        Text(verbatim: "Continue watching")
                            .kitFont(.title2)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .accessibilityAddTraits(.isHeader)
                        ContinueWatchingProfileGhost(showCount: false)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }

            Group {
                if kitWide {
                    HStack(alignment: .top, spacing: Spacing.foldGap) {
                        upNextCardGhost
                            .frame(width: leadingPane)
                            .frame(maxHeight: .infinity, alignment: .top)
                        inProgressLaneGhost(rows: rows)
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    }
                    .fixedSize(horizontal: false, vertical: true)
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s12) {
                        upNextCardGhost
                        inProgressLaneGhost(rows: rows)
                        if pose == .closed {
                            ContinueWatchingProfileGhost(showCount: true)
                        }
                    }
                }
            }
            .ghostPulse()
            .accessibilityHidden(true)
        }
        .padding(.horizontal, Spacing.page)
    }

    private var upNextCardGhost: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let cardHeight: CGFloat = kitWide ? 420 : 360

        return ZStack(alignment: .bottomLeading) {
            VStack(alignment: .leading, spacing: 0) {
                // Floating top bar (`UP_NEXT_TOP`)
                HStack(alignment: .center, spacing: Spacing.s8) {
                    Capsule()
                        .fill(.white.opacity(0.08))
                        .frame(width: kitWide ? 208 : 176, height: kitWide ? 32 : 28)
                    Spacer(minLength: 0)
                    Circle()
                        .fill(.white.opacity(0.08))
                        .frame(width: 40, height: 40)
                }
                .padding(.horizontal, kitWide ? Spacing.s16 : Spacing.s12)
                .padding(.top, kitWide ? Spacing.s16 : Spacing.s12)

                Spacer(minLength: 0)

                // Bottom body (`UP_NEXT_BODY`): logo + facts + inset bar
                VStack(alignment: .leading, spacing: kitWide ? Spacing.s20 : Spacing.s12) {
                    RoundedRectangle(cornerRadius: 8)
                        .fill(.white.opacity(0.08))
                        .frame(width: kitWide ? 220 : 168, height: kitWide ? 64 : 48)
                        .frame(height: kitWide ? 84 : 64, alignment: .bottomLeading)

                    Capsule()
                        .fill(.white.opacity(0.08))
                        .frame(width: kitWide ? 240 : 192, height: 14)

                    upNextBarGhost
                }
                .padding(kitWide ? Spacing.s24 + Spacing.s4 : Spacing.s16)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(minHeight: cardHeight, idealHeight: cardHeight, maxHeight: kitWide ? .infinity : cardHeight)
        .background(.white.opacity(0.05), in: shape)
        .overlay {
            shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
    }

    private var upNextBarGhost: some View {
        let barShape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: Spacing.s12 - Spacing.s2) {
                RoundedRectangle(cornerRadius: 6)
                    .fill(.white.opacity(0.1))
                    .frame(width: 52, height: 22)
                Capsule()
                    .fill(.white.opacity(0.08))
                    .frame(width: kitWide ? 160 : 128, height: 16)
                Spacer(minLength: 0)
            }

            HStack(spacing: Spacing.s16) {
                Capsule()
                    .fill(.white.opacity(0.1))
                    .frame(maxWidth: .infinity)
                    .frame(height: 4)
                Capsule()
                    .fill(.white.opacity(0.08))
                    .frame(width: 132, height: 12)
            }
            .frame(height: 10)
        }
        .padding(kitWide ? Spacing.s20 : 14)
        .background(.white.opacity(0.06), in: barShape)
    }

    private func inProgressLaneGhost(rows: Int) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: 10) {
                Circle()
                    .fill(Color.cyan.opacity(0.45))
                    .frame(width: 8, height: 8)
                Text("In progress")
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Capsule()
                    .fill(.white.opacity(0.1))
                    .frame(width: 28, height: 22)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 2)
            .padding(.top, 2)
            .padding(.bottom, 6)

            VStack(spacing: 0) {
                ForEach(0..<rows, id: \.self) { index in
                    if index > 0 {
                        Rectangle()
                            .fill(.white.opacity(0.08))
                            .frame(height: 1)
                    }
                    inProgressRowGhost
                        .padding(.vertical, kitWide ? 14 : 12)
                }
            }
        }
        .padding(kitWide ? 18 : Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .background(.white.opacity(0.03), in: shape)
        .overlay {
            shape.fill(
                LinearGradient(
                    stops: [
                        .init(color: .white.opacity(0.05), location: 0),
                        .init(color: .clear, location: 0.35),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
        }
        .overlay {
            shape.strokeBorder(.white.opacity(0.1), lineWidth: 0.75)
        }
    }

    private var inProgressRowGhost: some View {
        HStack(alignment: .center, spacing: Spacing.s16) {
            RoundedRectangle(cornerRadius: 6)
                .fill(.white.opacity(0.08))
                .frame(width: 48, height: 72)

            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 10) {
                    Capsule()
                        .fill(.white.opacity(0.08))
                        .frame(width: 112, height: 16)
                    Spacer(minLength: 0)
                    Capsule()
                        .fill(.white.opacity(0.06))
                        .frame(width: 44, height: 12)
                }

                Capsule()
                    .fill(.white.opacity(0.1))
                    .frame(maxWidth: .infinity)
                    .frame(height: 6)

                HStack(spacing: 10) {
                    RoundedRectangle(cornerRadius: 6)
                        .fill(.white.opacity(0.08))
                        .frame(width: 52, height: 22)
                    Capsule()
                        .fill(.white.opacity(0.06))
                        .frame(width: 96, height: 12)
                    Spacer(minLength: 0)
                }
                .padding(.top, Spacing.s4)
            }

            Circle()
                .fill(.white.opacity(0.08))
                .frame(width: 40, height: 40)
        }
    }
}

/// Shared `"Your profile"` button label used by both `ContinueWatchingSection`
/// and `ContinueWatchingProfileGhost` so loaded and skeleton capsules share
/// exact width, height, padding, and border.
struct ContinueWatchingProfileLabel: View {
    var count: Int? = nil

    var body: some View {
        HStack(spacing: Spacing.s8) {
            Image(systemName: "person")
                .font(.system(size: 13, weight: .medium))
            Text(count.map { "Your profile · \($0) in progress" } ?? "Your profile")
                .monospacedDigit()
        }
    }
}

struct ContinueWatchingProfileGhost: View {
    var showCount = false

    var body: some View {
        Button {} label: {
            ContinueWatchingProfileLabel(count: showCount ? 12 : nil)
                .opacity(0)
                .overlay {
                    HStack(spacing: Spacing.s8) {
                        Circle()
                            .fill(.white.opacity(0.14))
                            .frame(width: 13, height: 13)
                        Capsule()
                            .fill(.white.opacity(0.14))
                            .frame(maxWidth: .infinity)
                            .frame(height: 11)
                    }
                }
        }
        .buttonStyle(.borderedCapsule(.sm))
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
