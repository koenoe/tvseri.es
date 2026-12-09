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
                        // The web's `GetStarted.tsx` routes: Services to the
                        // streaming services settings and Seen to the profile's
                        // Get started card. The app has no streaming services
                        // or connected apps settings, so Services opens that
                        // card too (it holds the services picker), and History
                        // stays on the profile's History.
                        switch step.kind {
                        case .services, .alreadySeen, .unknown: onOpenYou(.overview)
                        case .history: onOpenYou(.history)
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
        let rest = data.laneRows(wide: kitWide)
        let sideBySide = kitWide && !rest.isEmpty
        return VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : 22) {
            ContinueWatchingHeader(showsLink: pose != .closed) {
                profileLink()
            }

            ContinueWatchingPanes(
                sideBySide: sideBySide,
                card: {
                    UpNextCardView(
                        item: head,
                        stretchToRow: sideBySide,
                        onOpenRemote: onOpenRemote,
                        onOpenRemoteFromMenu: onOpenRemoteFromMenu,
                        onOpenHistory: onOpenHistory
                    )
                },
                lane: rest.isEmpty ? nil : inProgressLane(count: data.count, rows: rest),
                footer: {
                    if pose == .closed {
                        profileLink(count: rest.isEmpty ? nil : data.count)
                    }
                }
            )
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
            // Web `HOME_LANE` (`BAR_GLASS` surface: `bg-white/[0.03]` + top sheen + top-lit specular hairline)
            WebGlassChrome(shape: shape, tintOpacity: WebGlass.barTintOpacity, includeDropShadow: true)
        }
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
    /// The viewer's last answer, or on a cold launch the placeholder cut to
    /// the saved hint's count: its lane rows are the ghost's, so the card
    /// and lane land where their ghosts were.
    let data: HomeMe.ContinueWatching

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let rows = data.laneRows(wide: kitWide).count
        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : 22) {
            ContinueWatchingHeader(showsLink: pose != .closed) {
                ContinueWatchingProfileGhost(showCount: false)
            }

            ContinueWatchingPanes(
                sideBySide: kitWide && rows > 0,
                card: { upNextCardGhost(stretchToRow: kitWide && rows > 0) },
                lane: rows > 0 ? inProgressLaneGhost(rows: rows) : nil,
                footer: {
                    if pose == .closed {
                        ContinueWatchingProfileGhost(showCount: rows > 0)
                    }
                }
            )
            .ghostPulse()
            .accessibilityHidden(true)
        }
        .padding(.horizontal, Spacing.page)
    }

    /// As tall as the row beside a lane open wide, as `UpNextCardView`'s
    /// `stretchToRow`; its own height otherwise.
    private func upNextCardGhost(stretchToRow: Bool) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let cardHeight: CGFloat = kitWide ? 420 : 360

        return ZStack(alignment: .bottomLeading) {
            VStack(alignment: .leading, spacing: 0) {
                // Floating top bar (`UP_NEXT_TOP`)
                HStack(alignment: .center, spacing: Spacing.s8) {
                    Ghost(shape: Capsule())
                        .frame(width: kitWide ? 208 : 176, height: kitWide ? 32 : 28)
                    Spacer(minLength: 0)
                    Ghost(shape: Circle())
                        .frame(width: 40, height: 40)
                }
                .padding(.horizontal, kitWide ? Spacing.s16 : Spacing.s12)
                .padding(.top, kitWide ? Spacing.s16 : Spacing.s12)

                Spacer(minLength: 0)

                // Bottom body (`UP_NEXT_BODY`): logo + facts + inset bar
                VStack(alignment: .leading, spacing: kitWide ? Spacing.s20 : Spacing.s12) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 8))
                        .frame(width: kitWide ? 220 : 168, height: kitWide ? 64 : 48)
                        .frame(height: kitWide ? 84 : 64, alignment: .bottomLeading)

                    Ghost(shape: Capsule())
                        .frame(width: kitWide ? 240 : 192, height: 14)

                    upNextBarGhost
                }
                .padding(kitWide ? Spacing.s24 + Spacing.s4 : Spacing.s16)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(minHeight: cardHeight, idealHeight: cardHeight, maxHeight: stretchToRow ? .infinity : cardHeight)
        // Flat, as the web's `FLAT`: no border on a ghost.
        .background { Ghost(shape: shape) }
    }

    private var upNextBarGhost: some View {
        let barShape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: Spacing.s12 - Spacing.s2) {
                Ghost(shape: RoundedRectangle(cornerRadius: 6))
                    .frame(width: 52, height: 22)
                Ghost(shape: Capsule())
                    .frame(width: kitWide ? 160 : 128, height: 16)
                Spacer(minLength: 0)
            }

            HStack(spacing: Spacing.s16) {
                Ghost(shape: Capsule())
                    .frame(maxWidth: .infinity)
                    .frame(height: 4)
                Ghost(shape: Capsule())
                    .frame(width: 132, height: 12)
            }
            .frame(height: 10)
        }
        .padding(kitWide ? Spacing.s20 : 14)
        .background { Ghost(shape: barShape) }
    }

    private func inProgressLaneGhost(rows: Int) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: 10) {
                Ghost(shape: Circle())
                    .frame(width: 8, height: 8)
                Text("In progress")
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Ghost(shape: Capsule())
                    .frame(width: 28, height: 22)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 2)
            .padding(.top, 2)
            .padding(.bottom, 6)

            VStack(spacing: 0) {
                ForEach(0..<rows, id: \.self) { index in
                    if index > 0 {
                        Ghost(shape: Rectangle())
                            .frame(height: 1)
                    }
                    inProgressRowGhost
                        .padding(.vertical, kitWide ? 14 : 12)
                }
            }
        }
        .padding(kitWide ? 18 : Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        // The lane's glass as a flat ghost (`FLAT`).
        .background { Ghost(shape: shape) }
    }

    private var inProgressRowGhost: some View {
        HStack(alignment: .center, spacing: Spacing.s16) {
            Ghost(shape: RoundedRectangle(cornerRadius: 6))
                .frame(width: 48, height: 72)

            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 10) {
                    Ghost(shape: Capsule())
                        .frame(maxWidth: 112)
                        .frame(height: 16)
                    Spacer(minLength: 0)
                    Ghost(shape: Capsule())
                        .frame(width: 44, height: 12)
                }

                Ghost(shape: Capsule())
                    .frame(maxWidth: .infinity)
                    .frame(height: 6)

                HStack(spacing: 10) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 6))
                        .frame(width: 52, height: 22)
                    Ghost(shape: Capsule())
                        .frame(maxWidth: 96)
                        .frame(height: 12)
                    Spacer(minLength: 0)
                }
                .padding(.top, Spacing.s4)
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            Ghost(shape: Circle())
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

/// "Your profile" still to come: the real capsule, its label sizing the
/// box unseen, drawn as a flat ghost (`ghostFace`).
struct ContinueWatchingProfileGhost: View {
    var showCount = false

    var body: some View {
        Button {} label: {
            ContinueWatchingProfileLabel(count: showCount ? 12 : nil)
        }
        .buttonStyle(.borderedCapsule(.sm))
        .ghostFace(Capsule())
    }
}

extension HomeMe.ContinueWatching {
    /// The In progress lane under or beside the Up next card: the next three
    /// open wide, the next one otherwise, none for a single series. The
    /// section and its ghost both read it.
    func laneRows(wide: Bool) -> [HomeMe.ContinueItem] {
        Array(items.dropFirst().prefix(wide ? 3 : 1))
    }
}
