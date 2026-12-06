import SwiftUI

/// A toy's bordered sm capsule (Another pair, Another path): the boards'
/// `k-btn k-sm k-borderedbtn k-has-icon`, its icon then bodySm 500 words.
struct ToyCapsule: View {
    let title: LocalizedStringResource
    let icon: Glyph
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Label {
                Text(title)
                    .kitFont(.bodySm, weight: .medium)
            } icon: {
                GlyphIcon(glyph: icon)
                    .accessibilityHidden(true)
            }
            .lineLimit(1)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.capsule)
        .tint(.white)
    }
}
