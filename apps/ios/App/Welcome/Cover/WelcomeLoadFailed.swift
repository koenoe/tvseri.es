import Core
import SwiftUI

/// The cover when the welcome's own answer couldn't load: a step of its
/// own, in the steps' frame, with the config's heading and line (the answer
/// that failed can't give them). Set up later is the top row's and Try
/// again the foot's primary (`WelcomeCoverStage`).
struct WelcomeLoadFailed: View {
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        ScrollView {
            WelcomeStepHead(title: model.config.welcome.failed, bodyText: model.config.welcome.failedBody)
                .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
                .padding(.top, WelcomeLayout.stepTopPadding)
                .padding(.bottom, Spacing.s24)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .defaultScrollAnchor(.center, for: .alignment)
    }
}
