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
    /// Where the fitted mark sits in the frame (a network's wordmark keeps
    /// the web's `object-left`).
    var alignment: Alignment = .center
    /// The art's box, when the caller sizes the mark to its ratio. Only the
    /// art takes it: a name written in its place keeps its own width, never
    /// squeezed into a box drawn for a wordmark (TWEAKED, 10 Dec).
    var size: CGSize?
    @ViewBuilder let fallback: Fallback

    @Environment(\.displayScale) private var displayScale
    @Environment(\.pose) private var pose
    @State private var failed: String?

    var body: some View {
        if failed != url, let address = Picture.address(url, slot: slot, pose: pose, displayScale: displayScale) {
            RemoteImage(address, slot: slot, contentMode: .fit, alignment: alignment) {
                failed = url
            } loading: {
                Color.clear
            }
            .id(address)
            .frame(width: size?.width, height: size?.height, alignment: alignment)
            .accessibilityHidden(true)
        } else {
            fallback
        }
    }
}

extension LogoMark where Fallback == Text {
    /// A network's wordmark, or its name written when there's none.
    init(network url: String, name: String, alignment: Alignment = .center, size: CGSize? = nil) {
        self.init(url: url, slot: .logo, alignment: alignment, size: size) { Text(name) }
    }
}
