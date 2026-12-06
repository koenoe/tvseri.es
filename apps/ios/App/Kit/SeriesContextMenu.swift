import AuthenticationServices
import Core
import SwiftUI

extension View {
    /// The long press on a series tile (Overlays · Context menu board): the
    /// system lifts the tile itself as the preview, in `shape` (the tile's
    /// own corners), and lists the Remote's keys in the Remote's order and
    /// groups (`RemoteKey`), hiding the ones the Remote would show off.
    /// Every series tile takes it, so a long press works the same anywhere.
    func seriesContextMenu(in shape: some Shape) -> some View {
        contentShape(.contextMenuPreview, shape)
            .contextMenu {
                SeriesMenuKeys()
            }
    }
}

/// The menu's items. Signed out, the web's tile Remote: Watched next
/// episode, then Edit watch history…, Add to favourites and Add to
/// watchlist, each asking to sign in. Signed in the app can't mark yet, so,
/// as the Remote sheet, no keys: the menu doesn't open until marking lands.
private struct SeriesMenuKeys: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        if model.phase != .signedIn {
            ForEach(RemoteKey.signedOut, id: \.self) { group in
                Section {
                    ForEach(group, id: \.self) { key in
                        Button {
                            Task { await model.signIn(with: webAuthenticationSession) }
                        } label: {
                            Label {
                                Text(key.menuTitle)
                            } icon: {
                                Image(key.glyph.image(bold: legibility == .bold))
                            }
                        }
                        .disabled(model.isSigningIn)
                    }
                }
            }
        }
    }
}
