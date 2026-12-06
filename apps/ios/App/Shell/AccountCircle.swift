import AuthenticationServices
import Core
import SwiftUI

/// The Account circle: "Sign in" when signed out, as the web's header; the
/// account menu once signed in. One symbol in both, so the pair keeps its
/// shape.
struct AccountCircle: View {
    @Binding var sheet: ShellSheet?
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        if model.phase == .signedIn {
            AccountMenu(sheet: $sheet)
        } else {
            Button(.signIn, systemImage: "person.crop.circle") {
                Task { await model.signIn(with: webAuthenticationSession) }
            }
            .disabled(model.isSigningIn)
        }
    }
}
