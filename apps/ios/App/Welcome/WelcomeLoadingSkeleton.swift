import Core
import SwiftUI

/// Step-aware skeleton while `GET /api/app/welcome` loads so both post-login
/// opens (Intro) and deep-links from Finish setting up paint the exact
/// step's layout immediately instead of a generic spinner.
struct WelcomeLoadingSkeleton: View {
    let startPart: SetupPart?

    /// The step dots before the welcome's answer: the part's place among
    /// the server's steps (the config's `welcome.steps`), never the app's
    /// own part list; none for a part the server doesn't list.
    static func stepIndex(for part: SetupPart?, in steps: [SetupPart]) -> (index: Int, total: Int)? {
        guard let part, let index = steps.firstIndex(of: part) else { return nil }
        return (index, steps.count)
    }

    var body: some View {
        switch startPart {
        case nil, .unknown:
            WelcomeIntroSkeleton()
        case .services:
            WelcomeServicesSkeleton()
        case .watching:
            WelcomeGridSkeleton(part: .watching)
        case .watched:
            WelcomeGridSkeleton(part: .watched)
        case .username:
            WelcomeUsernameSkeleton()
        case .history:
            WelcomeHistorySkeleton()
        }
    }
}
