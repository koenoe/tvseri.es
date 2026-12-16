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

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    private var session: WelcomeSession { run.session }

    /// Whether a step's row shows: on a step, or while one loads or failed
    /// (`WelcomeRun.onOpening`). The opening has none.
    static func shows(_ run: WelcomeRun) -> Bool {
        !run.onOpening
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

    /// One row from the first frame (loading, failed, the step), so it
    /// keeps its place and identity as the answer lands: Set up later is the
    /// config's until then and works from the first frame.
    private var stepTopRow: some View {
        WelcomeTopChrome(
            step: step,
            laterLabel: session.welcome?.actions.later ?? model.config.welcome.later,
            showsLater: step.map { $0.index != $0.total - 1 } ?? true,
            placement: .bar,
            onBack: onBack,
            onLater: onLater
        )
    }

    /// The step's place; while it loads, its dots and Back standing in
    /// (touching nothing); none once it failed (nothing to go back to) or
    /// for a part the server doesn't list.
    private var step: WelcomeTopChrome.Step? {
        if let welcome = session.welcome, let index = session.flow.index {
            return WelcomeTopChrome.Step(
                index: index,
                total: session.flow.steps.count,
                label: session.flow.stepLabel(welcome.actions) ?? "",
                canGoBack: session.flow.canGoBack,
                backLabel: welcome.actions.back
            )
        }
        guard run.phase == .loading, let skeleton = run.skeletonStep else { return nil }
        return WelcomeTopChrome.Step(index: skeleton.index, total: skeleton.total, label: "", canGoBack: true, backLabel: "", isLive: false)
    }
}
