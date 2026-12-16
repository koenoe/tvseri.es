import SwiftUI

/// The services step still to come: the head with its pill, the Popular
/// card's heading, region line and filter, two rows of service ghosts and
/// Show all, over the foot.
struct WelcomeServicesSkeleton: View {
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
            Spacer(minLength: 0)
            WelcomeSkeletonHead(withPill: true)
            VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s20 : Spacing.s24) {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    HStack {
                        GhostLine(.body, width: .points(160))
                        Spacer()
                        GhostLine(.meta, width: .points(64))
                    }
                    GhostLine(.meta, width: .points(210))
                    Ghost(shape: Capsule())
                        .frame(height: 44)
                        .padding(.top, Spacing.s4)
                }
                WelcomeServiceGhostGrid(rows: 2)
                GhostLine(.bodySm, width: .points(92))
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.top, Spacing.s4)
            }
            .padding(WelcomeLayout.cardPadding(for: pose))
            .settingsCard()
            Spacer(minLength: 0)
        }
        .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
        .padding(.top, WelcomeLayout.stepTopPadding)
        .padding(.bottom, Spacing.s24)
        .safeAreaBar(edge: .bottom) { WelcomeSkeletonFoot() }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
