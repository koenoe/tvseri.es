import Core
import SwiftUI

/// The list in the card and, under it, the page of a pass on its way or open
struct UnderPasses<Pages: View>: ViewModifier {
    let room: PassRoom
    let radius: CGFloat
    let isOpen: Bool
    @ViewBuilder let pages: () -> Pages

    func body(content: Content) -> some View {
        content
            .modifier(PassListEdge(room: room, radius: radius))
            // Never hidden(false): that would let VoiceOver into the
            // sidebar put away under it
            .accessibilityHidden(true, isEnabled: isOpen)
            .allowsHitTesting(!isOpen)
            // Under the stack, so the passes falling away stay whole over
            // the blocks coming up (18 Dec: text over text half-way)
            .background(alignment: .top) { pages() }
    }
}

/// One view for each opened page there is (`PassFlightDriver.onStage`), read
/// here so a page coming or going isn't Settings' own update
struct OnStage<Page: View>: View {
    let part: PassPart
    @ViewBuilder let page: (String) -> Page

    @Environment(\.passFlight) private var flight

    var body: some View {
        ForEach(flight?.onStage(part) ?? [], id: \.self) { page($0) }
    }
}
