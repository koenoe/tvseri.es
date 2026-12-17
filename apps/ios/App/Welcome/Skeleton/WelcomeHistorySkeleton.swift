import SwiftUI

/// The history step still to come: the head and the website link's card,
/// over the foot with its line and Skip to Home.
struct WelcomeHistorySkeleton: View {
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
            Spacer(minLength: 0)
            WelcomeSkeletonHead(bodyLines: 2)
            HStack(spacing: Spacing.s16) {
                Ghost(shape: RoundedRectangle(cornerRadius: 12))
                    .frame(width: 44, height: 44)
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    GhostLine(.body, width: .points(170))
                    GhostLine(.meta, width: .points(220))
                    GhostLine(.meta, width: .points(150))
                }
                Spacer(minLength: 0)
                Ghost(shape: RoundedRectangle(cornerRadius: 4))
                    .frame(width: 16, height: 16)
            }
            .padding(WelcomeLayout.cardPadding(for: pose))
            .settingsCard()
            Spacer(minLength: 0)
        }
        .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
        .padding(.top, WelcomeLayout.stepTopPadding)
        .padding(.bottom, Spacing.s24)
        .frame(maxWidth: 560)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .safeAreaBar(edge: .bottom) { WelcomeSkeletonFoot(leading: .line) }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
