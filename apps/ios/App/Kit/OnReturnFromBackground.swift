import SwiftUI

extension View {
    /// Ignore interruptions that only make the scene inactive.
    func onReturnFromBackground(_ action: @escaping @MainActor () async -> Void) -> some View {
        modifier(OnReturnFromBackground(action: action))
    }
}

private struct OnReturnFromBackground: ViewModifier {
    let action: @MainActor () async -> Void

    @Environment(\.scenePhase) private var scenePhase
    @State private var wasBackgrounded = false

    func body(content: Content) -> some View {
        content.onChange(of: scenePhase) { _, phase in
            if phase == .background {
                wasBackgrounded = true
            } else if phase == .active, wasBackgrounded {
                wasBackgrounded = false
                Task { await action() }
            }
        }
    }
}
