import SwiftUI

/// The opening still to come: the top pill, the display title, its line and
/// Start, on the foot as the opening sits.
struct WelcomeIntroSkeleton: View {
    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Spacer(minLength: 0)
            Ghost(shape: Capsule())
                .frame(width: 196, height: 24)
            GhostLine(.display, width: .points(220))
            VStack(alignment: .leading, spacing: Spacing.s6) {
                GhostLine(.bodySm, width: .fraction(0.92))
                GhostLine(.bodySm, width: .fraction(0.68))
            }
            .frame(maxWidth: 420, alignment: .leading)
            Ghost(shape: Capsule())
                .frame(width: pose == .closed ? nil : 156, height: CapsuleSize.lg.scaledHeight(at: typeSize))
                .frame(maxWidth: pose == .closed ? .infinity : 156)
                .padding(.top, Spacing.s8)
        }
        .padding(.horizontal, WelcomeLayout.introHorizontalInset(for: pose))
        .padding(.bottom, pose == .closed ? 36 : pose == .tall ? Spacing.s40 : Spacing.s48)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
