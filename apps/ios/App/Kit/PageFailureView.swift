import Core
import SwiftUI

/// The web's error pages for a page with nothing to draw (`ErrorState.tsx`,
/// `DataDownView.tsx`, `NotFoundView.tsx`), driven by `AppModel.scenes`
/// (`GET /api/app/content/scenes`), one piece for every page that splits
/// them (a series, a person, a landing):
/// - `.unavailable`: `dataDown` (`S05E03 · CAN’T LOAD SERIES`, Friends still)
/// - `.notFound`: `notFound` (`S04E04 · PAGE NOT FOUND`, Lost still)
struct PageFailureView: View {
    let failure: PageFailure
    let retry: () -> Void
    /// Where Go back goes when the page isn't one `dismiss` closes (a
    /// member's Library over its tab); nil: `dismiss`.
    var onGoBack: (() -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dismiss) private var dismiss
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

                    Button { goBack() } label: {
                        CapsuleLabel(verbatim: "Go back", glyph: .chevronLeft16, size: .md)
                    }
                    .buttonStyle(.borderedCapsule(.md))
                } else {
                    Button { goBack() } label: {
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

    private func goBack() {
        if let onGoBack { onGoBack() } else { dismiss() }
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
