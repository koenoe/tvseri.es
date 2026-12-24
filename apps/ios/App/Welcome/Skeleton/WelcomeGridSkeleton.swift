import Core
import SwiftUI

/// A grid step still to come: the head, the watched step's tabs, and the
/// poster grid's ghosts (the step's own, `WelcomePosterGhostGrid`), over the
/// foot with its search.
struct WelcomeGridSkeleton: View {
    let part: SetupPart

    private var withTabs: Bool { part == .watched }

    var body: some View {
        WelcomeStepScroll(centred: false) {
            WelcomeSkeletonHead(bodyLines: withTabs ? 2 : 1)
            if withTabs {
                Ghost(shape: Capsule())
                    .frame(width: 248, height: 36)
                    .frame(maxWidth: .infinity, alignment: .center)
            }
            // Before the answer names Watched's first tab: the list the
            // step opens on until then.
            WelcomePosterGhostGrid(subline: (part == .watching ? WelcomeList.watching : WelcomeSession.firstWatchedList).readsServices)
        }
        .safeAreaBar(edge: .bottom) { WelcomeSkeletonFoot(leading: .search) }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
