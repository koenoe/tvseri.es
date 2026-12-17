import Core
import SwiftUI

/// The floating foot still to come: the grids' search, or the history
/// step's line, beside the step's primary capsule.
struct WelcomeSkeletonFoot: View {
    enum Leading {
        case none
        case search
        case line

        /// The start step's foot: what its skeleton draws beside the primary.
        init(_ part: SetupPart?) {
            self = switch part {
            case .watching, .watched: .search
            case .history: .line
            case .services, .username, .unknown, nil: .none
            }
        }
    }

    var leading: Leading = .none
    /// The failed screen's Try again in the primary's place, the ghosts
    /// beside it kept unseen: open wide the foot is a centred group, so it
    /// stands exactly where the retry's ghost and the step's Continue do.
    var retry: (label: String, action: () -> Void)?

    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let barHeight = CapsuleSize.lg.scaledHeight(at: typeSize)
        HStack(spacing: Spacing.s8) {
            leadingGhosts(barHeight: barHeight)
                .opacity(retry == nil ? 1 : 0)
                .accessibilityHidden(retry != nil)
            if let retry {
                WelcomePrimaryCapsule(label: retry.label, minWidth: primaryMinWidth, action: retry.action)
                    .recordsSnapshotFrame("welcome-failed-primary")
            } else {
                Ghost(shape: Capsule())
                    .frame(width: WelcomeLayout.primaryLeastWidth(besideSearch: leading == .search), height: barHeight)
                    .recordsSnapshotFrame("welcome-skeleton-primary")
            }
        }
        .welcomeFootFrame()
    }

    private var primaryMinWidth: CGFloat {
        leading == .search ? WelcomeLayout.primaryMinWidthBesideSearch : WelcomeLayout.primaryMinWidth
    }

    @ViewBuilder
    private func leadingGhosts(barHeight: CGFloat) -> some View {
        switch leading {
        case .search:
            Ghost(shape: Capsule())
                .frame(height: barHeight)
                .frame(maxWidth: WelcomeLayout.searchMaxWidth(kitWide: kitWide))
        case .line:
            // The foot's line (`foot.line`), at the start
            GhostLine(.meta, width: .points(160))
                .frame(maxWidth: .infinity, alignment: .leading)
        case .none:
            Spacer(minLength: 0)
        }
    }
}
