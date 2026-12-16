import Core
import SwiftUI

/// A step's top row, in the room it covers below the safe top, and the
/// offline line under it. The row is the bar's own content, so the
/// system's soft edge rises behind it as the step scrolls, as under the
/// foot. The opening has none (`shows`): its `Later` floats over the art.
struct WelcomeCoverTopBar: View {
    let run: WelcomeRun
    let isOffline: Bool
    let onBack: () -> Void
    let onLater: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.windowCameraLine) private var windowCameraLine
    @Environment(\.dynamicTypeSize) private var typeSize

    private var session: WelcomeSession { run.session }

    /// Whether a step's row shows: off the opening, once there's an answer
    /// or a step to stand in for.
    static func shows(_ run: WelcomeRun) -> Bool {
        !run.session.flow.isOpening && (run.session.welcome != nil || run.startPart != nil)
    }

    var body: some View {
        VStack(spacing: Spacing.s8) {
            stepTopRow
            if isOffline, let welcome = session.welcome {
                WelcomeOfflineBanner(text: welcome.actions.offline)
                    .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
        .padding(.bottom, Spacing.s8)
    }

    @ViewBuilder
    private var stepTopRow: some View {
        if let welcome = session.welcome, let index = session.flow.index {
            WelcomeTopChrome(
                step: WelcomeTopChrome.Step(
                    index: index,
                    total: session.flow.steps.count,
                    label: session.flow.stepLabel(welcome.actions) ?? "",
                    canGoBack: session.flow.canGoBack,
                    backLabel: welcome.actions.back
                ),
                laterLabel: welcome.actions.later,
                showsLater: !session.flow.isLast,
                placement: .bar,
                onBack: onBack,
                onLater: onLater
            )
            .transition(.opacity)
        } else if session.welcome == nil, !session.failed, let skeleton = run.skeletonStep {
            // The same row as the loaded step's, Back included, so the dots
            // never move as the answer lands; nothing in it acts yet, and
            // Later waits for the server's word.
            WelcomeTopChrome(
                step: WelcomeTopChrome.Step(
                    index: skeleton.index,
                    total: skeleton.total,
                    // Hidden from VoiceOver until the answer brings its words
                    label: "",
                    canGoBack: true,
                    backLabel: ""
                ),
                laterLabel: "",
                showsLater: false,
                placement: .bar,
                onBack: {},
                onLater: {}
            )
            .allowsHitTesting(false)
            .accessibilityHidden(true)
            .transition(.opacity)
        } else {
            // No row (a failed load): its room stays, as with a row.
            Color.clear
                .frame(height: WelcomeTopChrome.reserved(pose: pose, windowSafeTop: windowSafeTop, cameraLine: windowCameraLine, typeSize: typeSize))
        }
    }
}
