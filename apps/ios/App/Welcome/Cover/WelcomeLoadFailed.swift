import Core
import SwiftUI

/// The cover when the welcome's own answer couldn't load: a step of its
/// own, in the steps' frame, with the config's heading and line (the answer
/// that failed can't give them). Set up later is the top row's and Try
/// again the foot's primary (`WelcomeCoverStage`).
struct WelcomeLoadFailed: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        WelcomeStepScroll(narrow: true) {
            WelcomeStepHead(title: model.config.welcome.failed, bodyText: model.config.welcome.failedBody)
        }
    }
}
