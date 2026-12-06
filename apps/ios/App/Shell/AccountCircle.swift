import AuthenticationServices
import Core
import SwiftUI

/// The Account circle: "Sign in" when signed out, as the web's header; the
/// account menu once signed in. One glyph in both, so the pair keeps its
/// shape.
struct AccountCircle: View {
    @Binding var sheet: ShellSheet?
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        if model.phase == .signedIn {
            AccountMenu(sheet: $sheet)
        } else {
            Button {
                Task { await model.signIn(with: webAuthenticationSession) }
            } label: {
                Label(.signIn, glyph: .userRound22, bold: legibility == .bold)
            }
            .disabled(model.isSigningIn)
        }
    }
}
