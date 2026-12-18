import SwiftUI

/// A step's head still to come: the display title, its line or two, and the
/// services step's top pill.
struct WelcomeSkeletonHead: View {
    var withPill = false
    var bodyLines = 1

    var body: some View {
        VStack(spacing: Spacing.s12) {
            GhostLine(.display, width: .points(240))
            VStack(spacing: Spacing.s6) {
                ForEach(0..<bodyLines, id: \.self) { line in
                    GhostLine(.bodySm, width: .points(line == 0 || line < bodyLines - 1 ? 250 : 180))
                }
            }
            if withPill {
                Ghost(shape: Capsule())
                    .frame(width: 196, height: 24)
                    .padding(.top, Spacing.s4)
            }
        }
        .frame(maxWidth: .infinity)
        .recordsSnapshotFrame("welcome-skeleton-head")
    }
}
