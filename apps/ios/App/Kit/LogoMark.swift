import Artwork
import SwiftUI

/// A streaming provider's or a network's logo, fitted in the caller's frame.
/// The web leaves a missing mark to each place (`ui/service/ServiceIcon.tsx`,
/// `ui/network/NetworkWordmark.tsx`), so the caller gives the fallback; a
/// failed load shows it too. A network's is its name as text
/// (`info/Information.tsx`).
struct LogoMark<Fallback: View>: View {
    let url: String
    var slot: DecodeSlot = .icon
    @ViewBuilder let fallback: Fallback

    @Environment(\.displayScale) private var displayScale
    @State private var failed: String?

    var body: some View {
        if failed != url, let address = Picture.address(url, slot: slot, displayScale: displayScale) {
            RemoteImage(address, slot: slot, contentMode: .fit) {
                failed = url
            } loading: {
                Color.clear
            }
            .id(address)
            .accessibilityHidden(true)
        } else {
            fallback
        }
    }
}

extension LogoMark where Fallback == Text {
    /// A network's wordmark, or its name written when there's none.
    init(network url: String, name: String) {
        self.init(url: url, slot: .logo) { Text(name) }
    }
}
