import AuthenticationServices
import Core
import SwiftUI

/// The other ways to sign in, as menu rows in the server's order: a passkey
/// runs the platform's passkey sheet; every other way opens its own flow in
/// the browser sheet (`provider=<id>`), so it ends with the external mark.
/// Never Apple: its button is right above, wherever the list opens from.
struct OtherWaysList: View {
    let ways: [SignInWay]
    /// After a way's sheet has ended: the overlay goes.
    let onDone: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var session

    var body: some View {
        VStack(alignment: .leading, spacing: MenuRow.spacing) {
            ForEach(ways) { way in
                Button {
                    // The overlay stays under the browser sheet until it
                    // ends: a sheet still leaving would refuse it.
                    Task {
                        await model.signIn(way, with: session)
                        onDone()
                    }
                } label: {
                    MenuRowLabel(
                        glyph: Self.glyph(for: way),
                        mark: way.id == "google" ? .googleG : nil,
                        title: way.label,
                        titleLineLimit: nil,
                        subtitle: way.detail,
                        subtitleLineLimit: nil,
                        accessibilityHint: way.kind == .web ? Text(.opensOnTheWebsite) : nil
                    ) {
                        MenuRowAccessoryMark(accessory: way.kind == .web ? .external : .none)
                    }
                }
                .buttonStyle(.menuRow)
                .disabled(model.isSigningIn)
                .recordsSnapshotFrame("sign-in-way-\(way.id)")
            }
        }
    }

    /// The emailed code's inbox, a passkey's lock (the web's Passkeys
    /// glyph); any way this build has no mark for, the web's globe.
    private static func glyph(for way: SignInWay) -> Glyph {
        switch way.kind {
        case .passkey: .lock16
        case .apple, .web: way.id == "code" ? .inbox16 : .globe18
        }
    }
}
