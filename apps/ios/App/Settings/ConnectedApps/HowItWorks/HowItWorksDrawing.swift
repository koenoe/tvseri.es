import Core
import SwiftUI

/// How it works' drawing, the web's `HowItWorksDrawing`: dashed zones, the
/// arrows and the boxes in the web's units, scaled to the page's width, in
/// the server's words. Across where the page is wide enough for its lines
/// to stay 10 pt, top to bottom otherwise (at most 440 wide, centred).
/// VoiceOver hears the server's one sentence for it.
struct HowItWorksDrawing: View {
    let words: HowItWorks
    /// Each service's logo, by id, for the service box
    let logos: [String: String]

    @State private var width: CGFloat = 0

    var body: some View {
        let across = HowItWorksGeometry.isAcross(width: width)
        let geometry = across ? HowItWorksGeometry.across : HowItWorksGeometry.down
        let shown = across ? width : min(width, HowItWorksGeometry.downMaxWidth)
        let scale = width > 0 ? shown / geometry.size.width : 0
        Color.clear
            .frame(maxWidth: .infinity)
            .frame(height: geometry.size.height * scale)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
            .overlay {
                if width > 0 {
                    HowItWorksParts(geometry: geometry, layout: across ? words.across : words.down, logos: logos)
                        .frame(width: geometry.size.width, height: geometry.size.height)
                        .scaleEffect(scale)
                        .frame(width: shown, height: geometry.size.height * scale)
                        // a turn that swaps drawings builds the new one
                        .id(across)
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: words.label))
            .accessibilityAddTraits(.isImage)
    }
}
