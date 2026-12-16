import SwiftUI

/// The username step still to come: the field with its hint, Another one
/// and the rules, then the profile preview with its rail.
struct WelcomeUsernameSkeleton: View {
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
            Spacer(minLength: 0)
            WelcomeSkeletonHead()
            VStack(alignment: .leading, spacing: Spacing.s20) {
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 12))
                        .frame(height: 48)
                    HStack(spacing: Spacing.s6) {
                        Ghost(shape: Circle()).frame(width: 13, height: 13)
                        GhostLine(.caption, width: .points(196))
                    }
                }
                HStack(spacing: Spacing.s12) {
                    Ghost(shape: Capsule()).frame(width: 112, height: 32)
                    GhostLine(.caption, width: .points(160))
                }
            }
            .padding(WelcomeLayout.cardPadding(for: pose))
            .settingsCard()
            VStack(alignment: .leading, spacing: Spacing.s16) {
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    GhostLine(.tileTitle, width: .points(116))
                    GhostLine(.meta, width: .points(164))
                }
                HStack(spacing: Spacing.s8) {
                    ForEach(0..<5, id: \.self) { _ in
                        Ghost(shape: RoundedRectangle(cornerRadius: 8))
                            .frame(width: 56, height: 84)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(WelcomeLayout.cardPadding(for: pose))
            .settingsCard()
            Spacer(minLength: 0)
        }
        .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
        .padding(.top, WelcomeLayout.stepTopPadding)
        .padding(.bottom, Spacing.s24)
        .frame(maxWidth: 560)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .safeAreaBar(edge: .bottom) { WelcomeSkeletonFoot() }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
