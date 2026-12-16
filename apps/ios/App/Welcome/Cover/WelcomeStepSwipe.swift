import Core
import SwiftUI

extension View {
    /// The welcome's step swipe over `run`'s steps.
    @MainActor func welcomeStepSwipe(run: WelcomeRun, onBack: @escaping () -> Void, onForward: @escaping () -> Void) -> some View {
        modifier(WelcomeStepSwipe(run: run, onBack: onBack, onForward: onForward))
    }
}

/// A deliberate horizontal swipe across the stage: right goes back, left
/// forward over steps already seen, with a selection tick. It yields to a
/// rail's own scroll and to a focused search.
private struct WelcomeStepSwipe: ViewModifier {
    let run: WelcomeRun
    let onBack: () -> Void
    let onForward: () -> Void

    @Environment(\.welcomeRailScrollGuard) private var railScrollGuard
    @State private var swipeHaptic = 0

    func body(content: Content) -> some View {
        content
            .simultaneousGesture(swipe)
            .sensoryFeedback(.selection, trigger: swipeHaptic)
    }

    private var swipe: some Gesture {
        DragGesture(minimumDistance: 24, coordinateSpace: .global)
            .onEnded { value in
                let session = run.session
                let action = WelcomeSwipe.decide(
                    translation: value.translation,
                    predicted: value.predictedEndTranslation,
                    canGoBack: session.flow.canGoBack,
                    canSwipeForward: session.flow.canSwipeForward,
                    searchFocused: run.search.isFocused,
                    railBlocking: railScrollGuard?.shouldBlockSwipe ?? false,
                    usernameDisabled: run.usernameAction.disabled,
                    isUsername: session.flow.part == .username
                )
                guard let action else { return }
                swipeHaptic &+= 1
                switch action {
                case .back: onBack()
                case .forward: onForward()
                case .submitUsername: run.usernameAction.triggerSubmit()
                }
            }
    }
}
