import SwiftUI

/// The history step still to come, where it will stand: the head and the
/// step's own ghosts, over the foot with its line and Skip to Home.
struct WelcomeHistorySkeleton: View {
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @State private var data = SettingsData()

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                WelcomeSkeletonHead(bodyLines: pose == .closed ? 3 : 2)
                ConnectedAppsList(content: .welcomeGhost, data: data, reload: {})
                    .connectionsGhost()
                    .padding(.horizontal, pose == .closed && !kitWide ? Spacing.s8 : 0)
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, WelcomeLayout.footFadeRoom)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .scrollDisabled(true)
        .defaultScrollAnchor(.center, for: .alignment)
        .welcomeFootClear()
        .safeAreaBar(edge: .bottom) { WelcomeSkeletonFoot(leading: .line) }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
