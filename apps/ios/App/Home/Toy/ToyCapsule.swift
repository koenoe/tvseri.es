import SwiftUI

/// A toy's bordered sm capsule (Another pair, Another path): the boards'
/// `k-btn k-sm k-borderedbtn k-has-icon`, its icon then bodySm 500 words.
struct ToyCapsule: View {
    let title: String
    let icon: Glyph
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            CapsuleLabel(verbatim: title, glyph: icon)
        }
        .buttonStyle(.borderedCapsule())
    }
}
