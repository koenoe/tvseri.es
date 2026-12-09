import Core
import SwiftUI

/// "This season didn't load." with Try again, as the web's inline failures.
struct RetryLine: View {
    let message: LocalizedStringResource
    let retry: () -> Void

    var body: some View {
        HStack(spacing: Spacing.s12) {
            Text(message)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
            Button(action: retry) {
                Text(.tryAgain)
            }
            .buttonStyle(.borderedCapsule(leadingIcon: false))
        }
    }
}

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
                GhostLine(.title3, width: .points(210), look: look)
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

/// Web-parity error pages for a failed or missing series (`ErrorState.tsx`,
/// `DataDownView.tsx`, `NotFoundView.tsx`), driven by `AppModel.scenes`
/// (`GET /api/app/content/scenes`):
/// - `.unavailable`: `dataDown` (`S05E03 · CAN’T LOAD SERIES`, Friends still)
/// - `.notFound`: `notFound` (`S04E04 · PAGE NOT FOUND`, Lost still)
struct SeriesFailure: View {
    let failure: SeriesPage.Failure
    let retry: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dismiss) private var dismiss
    @Environment(\.searchKeyboardLocked) private var searchKeyboardLocked
    @State private var visibleHeight: CGFloat = 0

    private var spec: ErrorSpec {
        let scenes = model.scenes
        switch failure {
        case .notFound:
            let notFound = scenes.notFound
            let still = notFound.stills.first { $0.id == "lost" }
                ?? notFound.stills.first
                ?? AppScenes.bundledFallback.notFound.stills[0]
            return ErrorSpec(
                image: Image(.stillLost),
                ground: Color(ink: still.ground),
                code: notFound.code,
                kicker: notFound.kicker,
                title: still.headline,
                body: notFound.body,
                quote: still.quote ?? "",
                credit: still.credit
            )
        case .unavailable:
            let dataDown = scenes.dataDown
            let still = dataDown.still
            return ErrorSpec(
                image: Image(.stillFriends),
                ground: Color(ink: still.ground),
                code: dataDown.code,
                kicker: dataDown.kicker,
                title: dataDown.title,
                body: dataDown.body,
                quote: still.quote ?? "",
                credit: still.credit
            )
        }
    }

    var body: some View {
        let s = spec
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Spacer(minLength: pose == .wide ? Spacing.s48 : stillHeight * 0.56)
                words(s, showsCredit: pose != .wide)
                    .frame(maxWidth: wordsWidth, alignment: .leading)
            }
            .padding(.horizontal, Spacing.page)
            .padding(.bottom, Spacing.s32)
            .frame(maxWidth: .infinity, minHeight: visibleHeight, alignment: .bottomLeading)
        }
        .ignoresSafeArea(.keyboard)
        .scrollBounceBehavior(.basedOnSize)
        .onScrollGeometryChange(for: CGFloat.self) { geometry in
            geometry.containerSize.height - geometry.contentInsets.top - geometry.contentInsets.bottom
        } action: { _, height in
            guard !searchKeyboardLocked else { return }
            visibleHeight = max(0, height)
        }
        .background(alignment: .top) { stillView(s) }
        .background(s.ground.ignoresSafeArea())
        .overlay(alignment: .bottomTrailing) {
            creditBlock(s)
                .padding(.trailing, Spacing.page)
                .padding(.bottom, Spacing.s32)
                .opacity(pose == .wide ? 1 : 0)
                .accessibilityHidden(pose != .wide)
        }
    }

    private func words(_ s: ErrorSpec, showsCredit: Bool) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HStack(spacing: Spacing.s8) {
                    Text(verbatim: s.code)
                        .kitFont(.caption, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s8)
                        .frame(minWidth: 54, minHeight: 22)
                        .background(.white.opacity(0.16), in: .rect(cornerRadius: 6))
                    Text(s.kicker)
                        .kitFont(.overline)
                        .textCase(.uppercase)
                        .foregroundStyle(.white.opacity(0.8))
                }
                Text(s.title)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(s.body)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
            }

            HStack(spacing: Spacing.s12) {
                if failure == .unavailable {
                    Button(action: retry) {
                        CapsuleLabel(title: .tryAgain, glyph: .refresh18, size: .md)
                    }
                    .buttonStyle(.primaryCapsule(.md, leadingIcon: true, fullWidth: false))

                    Button { dismiss() } label: {
                        CapsuleLabel(verbatim: "Go back", glyph: .chevronLeft16, size: .md)
                    }
                    .buttonStyle(.borderedCapsule(.md))
                } else {
                    Button { dismiss() } label: {
                        CapsuleLabel(verbatim: "Go back", glyph: .chevronLeft16, size: .md)
                    }
                    .buttonStyle(.primaryCapsule(.md, leadingIcon: true, fullWidth: false))
                }
            }

            if showsCredit {
                creditBlock(s)
            }
        }
    }

    private func creditBlock(_ s: ErrorSpec) -> some View {
        VStack(alignment: pose == .wide ? .trailing : .leading, spacing: Spacing.s4) {
            if !s.quote.isEmpty {
                Text(s.quote)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
            }
            Text(s.credit)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
        .accessibilityElement(children: .combine)
    }

    private func stillView(_ s: ErrorSpec) -> some View {
        s.image
            .resizable()
            .scaledToFill()
            .frame(height: pose == .wide ? nil : stillHeight)
            .frame(maxWidth: .infinity, maxHeight: pose == .wide ? .infinity : nil)
            .clipped()
            .overlay {
                LinearGradient(
                    stops: [.init(color: .black.opacity(0.5), location: 0), .init(color: .black.opacity(0), location: 0.2)],
                    startPoint: .top,
                    endPoint: .bottom
                )
                LinearGradient(
                    stops: [
                        .init(color: s.ground.opacity(0.95), location: 0),
                        .init(color: s.ground.opacity(0.86), location: 0.32),
                        .init(color: s.ground.opacity(0), location: 0.64),
                    ],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                .opacity(pose == .wide ? 1 : 0)
                LinearGradient(stops: footScrim(ground: s.ground), startPoint: .bottom, endPoint: .top)
            }
            .ignoresSafeArea()
            .accessibilityHidden(true)
    }

    private func footScrim(ground: Color) -> [Gradient.Stop] {
        pose == .wide
            ? [.init(color: ground.opacity(0.92), location: 0), .init(color: ground.opacity(0), location: 0.44)]
            : [.init(color: ground, location: 0), .init(color: ground.opacity(0.9), location: 0.36), .init(color: ground.opacity(0), location: 0.74)]
    }

    private var stillHeight: CGFloat { 520 }

    private var wordsWidth: CGFloat {
        let width = leadingPane ?? .infinity
        return min(width, Spacing.readingWidth)
    }
}

private struct ErrorSpec {
    let image: Image
    let ground: Color
    let code: String
    let kicker: String
    let title: String
    let body: String
    let quote: String
    let credit: String
}
