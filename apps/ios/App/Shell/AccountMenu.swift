import Core
import SwiftUI

/// The Account circle: who is signed in, Settings and Sign out, as the web's
/// account menu. "Your profile" waits for the profile screen.
struct AccountMenu: View {
    @Binding var sheet: ShellSheet?
    @Environment(AppModel.self) private var model

    var body: some View {
        Menu(.account, systemImage: "person.crop.circle") {
            Section {
                Button(.settings, systemImage: "gearshape") { sheet = .settings }
                Button(.signOut, systemImage: "rectangle.portrait.and.arrow.right") {
                    Task { await model.signOut() }
                }
            } header: {
                if let me = model.me {
                    Text(.accountHandle(me.username))
                }
            }
        }
    }
}
