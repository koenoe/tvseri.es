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
    var onOpenRemoteFromMenu: ((HomeMe.ContinueItem) -> Void)? = nil
    var onOpenHistory: (HomeMe.ContinueItem) -> Void = { _ in }

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var typeSize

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
                    UpNextCardView(
                        item: head,
                        stretchToRow: true,
                        onOpenRemote: onOpenRemote,
                        onOpenRemoteFromMenu: onOpenRemoteFromMenu,
                        onOpenHistory: onOpenHistory
                    )
                        .frame(width: leadingPane)
                        .frame(maxHeight: .infinity, alignment: .top)
                    inProgressLane(count: data.count, rows: rest)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                }
                .fixedSize(horizontal: false, vertical: true)
            } else {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    UpNextCardView(
                        item: head,
                        onOpenRemote: onOpenRemote,
                        onOpenRemoteFromMenu: onOpenRemoteFromMenu,
                        onOpenHistory: onOpenHistory
                    )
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
                        SegmentBarView(done: item.watchedCount, total: item.totalCount)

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
                    onOpenRemote: {
                        if let onOpenRemoteFromMenu {
                            onOpenRemoteFromMenu(item)
                        } else {
                            onOpenRemote(item, .zero)
                        }
                    },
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
}

/// Bespoke skeleton for Continue Watching matching web `ContinueGhost.tsx` +
/// `UpNextCardGhost.tsx`: real section title, full-bleed dark card with no
/// dashed poster frame, inset progress bar ghost, and `In progress` lane.
struct ContinueWatchingGhost: View {
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var typeSize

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
