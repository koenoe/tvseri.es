import AuthenticationServices
import Core
import SwiftUI

/// A write's toast on any screen signs in through the shell. The session is
/// read here, not in the shell's body: the system hands a new one as a sheet
/// comes and goes, and read there it re-ran the shell and the Library under
/// Settings held tall, each way (11 Dec, `SettingsOpenTests`).
struct ShellSignInPrompt: ViewModifier {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var session

    func body(content: Content) -> some View {
        content.task {
            let session = session
            SignInPrompt.run = { [model] in await model.signIn(with: session) }
        }
    }
}
