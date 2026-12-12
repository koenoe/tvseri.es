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
    /// The title row's sync note: open wide only (the web's from `md`).
    var syncNote: HomeMe.SyncNote? = nil
    var onOpenLibrary: (LibraryDestination) -> Void = { _ in }
    var onOpenSyncNote: (HomeMe.SyncNote.Destination) -> Void = { _ in }
    var onOpenRemote: (HomeMe.ContinueItem, CGRect) -> Void = { _, _ in }
    var onOpenRemoteFromMenu: ((HomeMe.ContinueItem) -> Void)? = nil
    var onOpenHistory: (HomeMe.ContinueItem) -> Void = { _ in }
    var onOpenConnectedApps: () -> Void = {}

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        if let getStarted {
            getStartedSection(getStarted)
        } else if let continueWatching, let head = continueWatching.items.first {
            continueSection(head: head, data: continueWatching)
        } else if kitWide, let syncNote {
            // Nothing in progress: the note alone in the slot, its glyph
            // flush with the page's edge (`STANDALONE_SYNC_NOTE`: `-ml-3`).
            ContinueSyncNoteSlot {
                ContinueSyncNote(note: syncNote) { onOpenSyncNote(syncNote.destination) }
            }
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
                // The web's `Badge` `count` (`GetStarted`).
                BadgePill(text: data.count, variant: .count)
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
                        // streaming services settings, Seen to the Get started
                        // card, History to Connected apps. Services opens that
                        // card too (it holds the services picker; it leads the
                        // Library's Overview); History opens the web's
                        // Connected apps, as Settings' "On tvseri.es" link.
                        switch step.kind.destination {
                        case .overview: onOpenLibrary(.overview)
                        case .connectedApps: onOpenConnectedApps()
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
                                    .foregroundStyle(.white)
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
                if kitWide, let syncNote {
                    ContinueSyncNote(note: syncNote) { onOpenSyncNote(syncNote.destination) }
                        // The note's box ends 8 before the link (`-mr-1`).
                        .padding(.trailing, Spacing.s8 - Spacing.s16)
                }
            } link: {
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
                lane: rest.isEmpty ? nil : InProgressLane(
                    // the series besides the card's: the web's `liveContinue` `laneCount`
                    count: max(0, data.count - 1),
                    rows: rest,
                    onOpenRemote: onOpenRemote,
                    onOpenRemoteFromMenu: onOpenRemoteFromMenu,
                    onOpenHistory: onOpenHistory,
                    besideCard: sideBySide,
                    showsRecentSync: true
                ),
                footer: {
                    if pose == .closed {
                        profileLink(count: rest.isEmpty ? nil : data.count)
                    }
                }
            )
        }
        .padding(.horizontal, Spacing.page)
    }

    private func profileLink(count: Int? = nil) -> some View {
        Button {
            onOpenLibrary(.overview)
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
    /// The last answer had a sync note (`HomeSlotHint.hasSyncNote`): its
    /// ghost holds the title row's place open wide.
    var syncNote = false

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let rows = data.laneRows(wide: kitWide).count
        let sideBySide = kitWide && rows > 0
        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : 22) {
            ContinueWatchingHeader(showsLink: pose != .closed) {
                if kitWide, syncNote {
                    ContinueSyncNoteGhost()
                        .ghostPulse()
                        .padding(.trailing, Spacing.s8 - Spacing.s16)
                }
            } link: {
                ContinueWatchingProfileGhost(showCount: false)
            }

            ContinueWatchingPanes(
                sideBySide: sideBySide,
                card: { upNextCardGhost(stretchToRow: sideBySide) },
                lane: rows > 0 ? inProgressLaneGhost(rows: rows, besideCard: sideBySide) : nil,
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

    /// As the lane (`InProgressLane.besideCard`): beside the card it takes
    /// the row's height and its rows share it.
    private func inProgressLaneGhost(rows: Int, besideCard: Bool) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let fill: CGFloat? = besideCard ? .infinity : nil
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
                        .frame(maxHeight: fill)
                }
            }
            .frame(maxHeight: fill)
        }
        .padding(kitWide ? 18 : Spacing.s16)
        .frame(maxWidth: .infinity, maxHeight: fill, alignment: .topLeading)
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
                        .frame(width: 50, height: 20)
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

extension HomeMe.GetStarted.Step.Kind {
    /// Where a Get started step can be done (572f4709b: "Series you've
    /// seen" opened the Library, which can't mark them).
    enum Destination: Equatable {
        /// The Library's Overview, whose Get started card holds the
        /// services picker and the series to mark.
        case overview
        /// Connected apps on the web.
        case connectedApps
    }

    var destination: Destination {
        switch self {
        case .services, .alreadySeen, .unknown: .overview
        case .history: .connectedApps
        }
    }
}
