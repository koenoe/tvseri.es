import Core
import SwiftUI

/// The cover when the welcome couldn't load: the config's words for it with
/// Try again, and Close.
struct WelcomeLoadFailed: View {
    let run: WelcomeRun
    let onClose: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        VStack(spacing: Spacing.s16) {
            // No answer, so the config's words for it.
            RetryLine(message: "\(model.config.welcome.failed)") {
                await run.session.load(model: model)
            }
            Button(String(localized: .close), action: onClose)
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
        }
        .padding(Spacing.page)
    }
}
