import SwiftUI

/// The floating foot still to come: the grids' search, or the history
/// step's Skip & finish, beside the step's primary capsule.
struct WelcomeSkeletonFoot: View {
    enum Leading {
        case none
        case search
        case dismiss
    }

    var leading: Leading = .none

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let barHeight = CapsuleSize.lg.scaledHeight(at: typeSize)
        HStack(spacing: Spacing.s8) {
            switch leading {
            case .search:
                Ghost(shape: Capsule())
                    .frame(height: barHeight)
                    .frame(maxWidth: WelcomeLayout.searchMaxWidth(kitWide: kitWide))
            case .dismiss:
                HStack(spacing: Spacing.s6) {
                    Ghost(shape: Circle())
                        .frame(width: 14, height: 14)
                    GhostLine(.bodySm, width: .points(88))
                }
                .padding(.horizontal, Spacing.s6)
                .frame(height: 44)
                Spacer(minLength: 0)
            case .none:
                Spacer(minLength: 0)
            }
            Ghost(shape: Capsule())
                .frame(width: leading == .search ? 124 : 136, height: barHeight)
        }
        .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
        .frame(maxWidth: .infinity)
        .padding(.top, Spacing.s8)
        .padding(.bottom, Spacing.s12)
    }
}
