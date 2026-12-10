import Core
import SwiftUI

/// The wall before its season answers (the web's `EpisodesSkeleton`): the
/// same `RowGrid` geometry as `EpisodeWall` (equal `wallGap`, `split:
/// leadingPane` open wide), and Focus and its tiles with each text line in
/// its own line box (`GhostLine`), so the loaded wall lands in their place.
/// `look: .failed` draws static dashed outlines behind `RetryLine` so a
/// failure never collapses it.
struct WallSkeleton: View {
    var look: GhostLook = .loading

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane

    var body: some View {
        let wide = pose == .wide
        let wallGap: CGFloat = switch pose {
        case .closed: Spacing.s12
        case .tall: Spacing.s16
        case .wide: Spacing.s24
        }

        VStack(alignment: .leading, spacing: wallGap) {
            RowGrid(
                columns: pose == .closed ? 1 : 2,
                split: wide ? leadingPane : nil,
                columnGap: wallGap,
                rowGap: wallGap
            ) {
                // Open wide Focus stands tall beside two tiles (`focusStandsTall`).
                FocusGhost(tall: wide, look: look)
                    .gridSpan(wide ? .tall : .row)
                    .recordsSnapshotFrame("wall-focus")
                TileGhost(look: look)
                    .recordsSnapshotFrame("wall-tile")
                if pose != .closed {
                    TileGhost(look: look)
                }
            }

            // Reserves the "Show all N episodes" fold bar height (56 pt).
            Ghost(shape: RoundedRectangle(cornerRadius: 12), look: look)
                .frame(height: 56)
        }
        .ghostPulse(look.pulses)
        .accessibilityHidden(true)
    }
}

/// `FocusTile`'s box: the still, then NEXT UP, the title, the overview (two
/// lines, three standing tall), the date and length, and what's left.
struct FocusGhost: View {
    let tall: Bool
    let look: GhostLook

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if tall {
                Color.clear.frame(maxHeight: .infinity)
            } else {
                Color.clear.aspectRatio(16 / 9, contentMode: .fit)
            }
            VStack(alignment: .leading, spacing: Spacing.s8) {
                GhostLine(.overline, width: .points(96), look: look)
                GhostLine(.title2, width: .points(210), look: look)
                GhostText(token: .bodySm, lines: tall ? 3 : 2, look: look)
                GhostLine(.meta, width: .points(150), look: look)
                GhostLine(.meta, width: .points(120), look: look)
            }
            .padding(Spacing.cardPad)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background { Ghost(shape: RoundedRectangle(cornerRadius: 12), look: look) }
    }
}

/// `EpisodeTileView`'s box: the still, then the code and title (`body`), two
/// lines of overview and the date and length.
struct TileGhost: View {
    let look: GhostLook

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Color.clear.aspectRatio(16 / 9, contentMode: .fit)
            VStack(alignment: .leading, spacing: Spacing.s8) {
                GhostLine(.body, weight: .semibold, width: .points(160), look: look)
                GhostText(token: .bodySm, lines: 2, look: look)
                GhostLine(.meta, width: .points(130), look: look)
            }
            .padding(Spacing.cardPad)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background { Ghost(shape: RoundedRectangle(cornerRadius: 12), look: look) }
    }
}

extension Series.SeasonOption {
    /// A loading chip grid's size: the season's own episode count, a
    /// typical season's when its subtitle names none.
    static func ghostChips(_ season: Series.SeasonOption?) -> Int {
        season?.episodeCount ?? 10
    }
}

/// 36 pt season line placeholder matching `SeasonLine` so switching seasons
/// never collapses the strip.
struct SeasonLineGhost: View {
    var body: some View {
        Ghost(shape: Capsule())
            .frame(height: 4)
            .frame(height: 36)
            .ghostPulse()
            .accessibilityHidden(true)
    }
}

/// `SeasonFacts`' line while a newly selected season loads: three facts in
/// the meta line box.
struct SeasonFactsGhost: View {
    var body: some View {
        HStack(spacing: Spacing.metaGap) {
            GhostLine(.meta, width: .points(78))
            GhostLine(.meta, width: .points(92))
            GhostLine(.meta, width: .points(64))
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}

/// The season block before the series answers (the web's `SeasonLineGhost`
/// and `SeasonFactsGhost`): `SeasonHeader`'s pose layout (stacked closed,
/// side by side tall and wide), the 36 pt line, then `WallSkeleton`. One
/// pulse for the block: the ghosts inside add none.
struct SeasonGhost: View {
    @Environment(\.pose) private var pose

    var body: some View {
        let headerLayout = pose == .closed
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s4))
            : AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.metaGap))

        VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                headerLayout {
                    Ghost(shape: Capsule())
                        .frame(width: 108, height: 24)
                        .frame(minHeight: 44)
                    SeasonFactsGhost()
                }
                SeasonLineGhost()
            }
            WallSkeleton()
        }
        .ghostPulse()
        .accessibilityHidden(true)
        .recordsSnapshotFrame("season")
    }
}
