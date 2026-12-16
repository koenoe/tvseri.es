import Core
import SwiftUI

/// A grid step still to come: the head, the watched step's tabs, and the
/// poster grid's ghosts (the step's own, `WelcomePosterGhostGrid`), over the
/// foot with its search.
struct WelcomeGridSkeleton: View {
    let part: SetupPart

    private var withTabs: Bool { part == .watched }

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                WelcomeSkeletonHead(bodyLines: withTabs ? 2 : 1)
                if withTabs {
                    Ghost(shape: Capsule())
                        .frame(width: 248, height: 36)
                        .frame(maxWidth: .infinity, alignment: .center)
                }
                // Before the answer names Watched's first tab: the list the
                // step opens on until then.
                WelcomePosterGhostGrid(subline: WelcomeLayout.posterSubline(part == .watching ? .watching : WelcomeSession.firstWatchedList))
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
        }
        .scrollIndicators(.hidden)
        .safeAreaBar(edge: .bottom) { WelcomeSkeletonFoot(leading: .search) }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
