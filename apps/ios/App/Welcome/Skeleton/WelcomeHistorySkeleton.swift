import SwiftUI

/// The history step still to come, where it will stand: the head and the
/// step's own ghosts, over the foot with its line and Skip to Home.
struct WelcomeHistorySkeleton: View {
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @State private var data = SettingsData()

    var body: some View {
        WelcomeStepScroll(narrow: true, foot: WelcomeLayout.footFadeRoom) {
            WelcomeSkeletonHead(bodyLines: pose == .closed ? 3 : 2)
            ConnectedAppsList(content: .welcomeGhost, data: data, reload: {}, onOpenPass: nil)
                .connectionsGhost()
                .padding(.horizontal, pose == .closed && !kitWide ? Spacing.s8 : 0)
        }
        .scrollDisabled(true)
        .welcomeFootClear()
        .safeAreaBar(edge: .bottom) { WelcomeSkeletonFoot(leading: .line) }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
