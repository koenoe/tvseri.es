import Core
import SwiftUI

/// Who is signed in: the username, and the email the sign-in code goes to.
struct MemberRow: View {
    let me: Me

    var body: some View {
        Label {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(.accountHandle(me.username))
                if let email = me.email {
                    Text(verbatim: email)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
        } icon: {
            Image(systemName: "person.crop.circle")
        }
        .accessibilityElement(children: .combine)
    }
}
