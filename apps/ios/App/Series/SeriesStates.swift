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

/// The wall before its season answers (the web's `EpisodesSkeleton`): uses the
/// same `RowGrid` geometry as `EpisodeWall` (equal `wallGap`, `split: leadingPane`
/// open wide) so Focus + Tiles + FoldRow reserve the real wall's geometry.
/// `look: .failed` draws static dashed outlines behind `RetryLine` so failures
/// never collapse.
struct WallSkeleton: View {
    var look: GhostLook = .loading

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane

    var body: some View {
        let wide = pose == .wide
        let columns = pose == .closed ? 1 : 2
        let wallGap: CGFloat = switch pose {
        case .closed: Spacing.s12
        case .tall: Spacing.s16
        case .wide: Spacing.s24
        }

        VStack(alignment: .leading, spacing: wallGap) {
            RowGrid(
                columns: columns,
                split: wide ? leadingPane : nil,
                columnGap: wallGap,
                rowGap: wallGap
            ) {
                focusGhost
                    .gridSpan(wide ? .tall : .row)
                tileGhost
                if !pose.isClosed {
                    tileGhost
                }
            }

            // Reserves the "Show all N episodes" fold bar height (56 pt).
            Ghost(shape: RoundedRectangle(cornerRadius: 12), look: look)
                .frame(height: 56)
        }
        .ghostPulse(look.pulses)
        .accessibilityHidden(true)
    }

    private var focusGhost: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: 0) {
            Color.clear.aspectRatio(16 / 9, contentMode: .fit)
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Ghost(shape: Capsule(), look: look).frame(width: 90, height: 12)
                Ghost(shape: Capsule(), look: look).frame(width: 210, height: 18)
                Ghost(shape: Capsule(), look: look).frame(maxWidth: .infinity).frame(height: 12)
                Ghost(shape: Capsule(), look: look).frame(width: 150, height: 12)
            }
            .padding(Spacing.cardPad)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background { Ghost(shape: shape, look: look) }
    }

    private var tileGhost: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: 0) {
            Color.clear.aspectRatio(16 / 9, contentMode: .fit)
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Ghost(shape: Capsule(), look: look).frame(width: 160, height: 14)
                Ghost(shape: Capsule(), look: look).frame(maxWidth: .infinity).frame(height: 12)
                Ghost(shape: Capsule(), look: look).frame(width: 120, height: 12)
            }
            .padding(Spacing.cardPad)
        }
        .background { Ghost(shape: shape, look: look) }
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

/// Placeholder facts matching `SeasonFacts`'s height inside `FlowLayout` while
/// a newly selected season is loading.
struct SeasonFactsGhost: View {
    var body: some View {
        HStack(spacing: Spacing.metaGap) {
            Ghost(shape: Capsule()).frame(width: 78, height: 14)
            Ghost(shape: Capsule()).frame(width: 92, height: 14)
            Ghost(shape: Capsule()).frame(width: 64, height: 14)
        }
        .frame(minHeight: 20)
        .ghostPulse()
        .accessibilityHidden(true)
    }
}

/// The season block before the series answers (the web's `SeasonLineGhost`
/// and `SeasonFactsGhost`): matches `SeasonHeader`'s exact pose layout (stacked
/// closed, side-by-side tall/wide), then the 36 pt line, then `WallSkeleton`.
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
                .ghostPulse()
                .accessibilityHidden(true)
                SeasonLineGhost()
            }
            WallSkeleton()
        }
    }
}

private extension Pose {
    var isClosed: Bool { self == .closed }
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
