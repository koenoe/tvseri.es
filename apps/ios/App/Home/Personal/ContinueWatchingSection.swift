import Artwork
import Core
import SwiftUI

/// Signed-in top slot right under the Spotlight: matches web's `ContinueWatching.tsx`,
/// `UpNextCard.tsx`, `UpNextBar.tsx`, `UpNextArt.tsx`, `InProgressLane.tsx`, and
/// `InProgressRow.tsx`:
/// - **Continue watching**:
///   - Full-bleed `UpNextCard` (`360 pt` phone / `>= 420 pt` wide, rounded-12, `1 pt white/10` rim)
///     with backdrop filling the whole card, `rgb(22 27 29)` web shades, floating top-left
///     `Last watched …` glass pill + top-right `⋯` menu circle, `TitleArt` + meta facts
///     (runtime, episodes & time left) + inset dark-glass `UpNextBar` (`S02E05` badge +
///     episode title + white progress bar beside `4 of 8 watched · 4 to watch`)
///   - **In progress** lane (`white/5`, `r12`, `• In progress` + count badge): `48×72` poster,
///     title + `N to go` on row 1, 6 pt segment bar on row 2, `S02E02` code pill + time-to-finish
///     fact on row 3, trailing `⋯` menu circle
///   - `→ Your profile` (`HeaderLinkButton`) at the title's end where the line has room, else none
struct ContinueWatchingSection: View {
    let continueWatching: HomeMe.ContinueWatching?
    /// The title row's sync note: open wide only (the web's from `md`).
    var syncNote: HomeMe.SyncNote? = nil
    /// A first sync's strip, under the title (spec §1.5); alone, in the
    /// section's place, while nothing is in progress
    var syncStrip: HomeMe.SyncStrip? = nil
    var onOpenLibrary: (LibraryDestination) -> Void = { _ in }
    var onOpenSyncNote: (HomeMe.SyncNote.Destination) -> Void = { _ in }
    var onOpenRemote: (HomeMe.ContinueItem, CGRect) -> Void = { _, _ in }

    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        // The sync note sits in the title row, never alone: nothing in
        // progress draws nothing.
        if let continueWatching, let head = continueWatching.items.first {
            continueSection(head: head, data: continueWatching)
        } else if let syncStrip {
            stripRow(syncStrip)
                .padding(.horizontal, Spacing.page)
        }
    }

    /// Closed (its ×), it leaves as Finish setting up does
    private func stripRow(_ strip: HomeMe.SyncStrip) -> some View {
        HomeSyncStrip(strip: strip) { onOpenSyncNote(.connectedApp(service: strip.service)) }
            .transition(.setupCard(reduceMotion: reduceMotion))
    }

    // MARK: - Continue watching (Up next + In progress lane)

    private func continueSection(head: HomeMe.ContinueItem, data: HomeMe.ContinueWatching) -> some View {
        let rest = data.laneRows(wide: kitWide)
        let sideBySide = kitWide && !rest.isEmpty
        let stretchLane = sideBySide && rest.count >= 3
        return VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : 22) {
            ContinueWatchingHeader {
                if kitWide, let syncNote {
                    ContinueSyncNote(note: syncNote) { onOpenSyncNote(syncNote.destination) }
                        // The note's box ends 8 before the link (`-mr-1`).
                        .padding(.trailing, Spacing.s8 - Spacing.s16)
                }
            } link: {
                HeaderLinkButton(title: "Your profile") { onOpenLibrary(.overview) }
            }
            if let syncStrip { stripRow(syncStrip) }

            ContinueWatchingPanes(
                sideBySide: sideBySide,
                stretchLane: stretchLane,
                card: {
                    UpNextCardView(
                        item: head,
                        stretchToRow: sideBySide,
                        onOpenRemote: onOpenRemote
                    )
                },
                lane: rest.isEmpty ? nil : InProgressLane(
                    count: data.laneCount,
                    rows: rest,
                    onOpenRemote: onOpenRemote,
                    stretchToFill: stretchLane
                )
            )
        }
        .padding(.horizontal, Spacing.page)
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

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let rows = data.laneRows(wide: kitWide).count
        let sideBySide = kitWide && rows > 0
        let stretchLane = sideBySide && rows >= 3
        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : 22) {
            ContinueWatchingHeader {
                if kitWide, syncNote {
                    ContinueSyncNoteGhost()
                        .ghostPulse()
                        .padding(.trailing, Spacing.s8 - Spacing.s16)
                }
            } link: {
                HeaderLinkGhost(title: "Your profile")
            }

            ContinueWatchingPanes(
                sideBySide: sideBySide,
                stretchLane: stretchLane,
                card: { upNextCardGhost(stretchToRow: sideBySide) },
                lane: rows > 0 ? inProgressLaneGhost(rows: rows, stretch: stretchLane) : nil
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

    /// Equal height to the card at 3 rows beside it, else its rows' height.
    private func inProgressLaneGhost(rows: Int, stretch: Bool) -> some View {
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
                        .frame(maxHeight: stretch ? .infinity : nil, alignment: .center)
                }
            }
        }
        .padding(kitWide ? 18 : Spacing.s16)
        .frame(maxWidth: .infinity, maxHeight: stretch ? .infinity : nil, alignment: .topLeading)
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

extension HomeMe.ContinueWatching {
    /// The In progress lane under or beside the Up next card: the next three
    /// open wide, the next one otherwise, none for a single series. The
    /// section and its ghost both read it.
    func laneRows(wide: Bool) -> [HomeMe.ContinueItem] {
        Array(items.dropFirst().prefix(wide ? 3 : 1))
    }
}
