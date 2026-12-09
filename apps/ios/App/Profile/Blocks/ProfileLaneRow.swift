import SwiftUI

/// Web `LANE_ROW` (`bg-white/4`, `r12`, `14 pt` padding, zero dividers):
/// shared row surface across Overview lanes and Visitor blocks.
struct ProfileLaneRow<Content: View>: View {
    var padding = EdgeInsets(top: 14, leading: 14, bottom: 14, trailing: 14)
    @ViewBuilder let content: () -> Content

    var body: some View {
        content()
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(padding)
            .background(.white.opacity(0.04), in: .rect(cornerRadius: 12))
    }
}
