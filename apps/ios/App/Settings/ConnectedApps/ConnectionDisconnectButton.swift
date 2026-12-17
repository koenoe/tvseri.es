import SwiftUI

/// Disconnect on a linked card and on Plex's: the web's `ServiceAccountActions`
/// button, its close glyph before the server's word. The ask comes after it.
struct ConnectionDisconnectButton: View {
    let label: String
    let action: () -> Void

    var body: some View {
        Button(role: .destructive, action: action) {
            ConnectionButton.label(label, glyph: .close16, .md)
        }
        .buttonStyle(ConnectionButton.style(.md))
    }
}
