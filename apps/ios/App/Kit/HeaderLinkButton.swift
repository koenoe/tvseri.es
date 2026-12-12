import SwiftUI

/// A section header's trailing link: the small bordered capsule with the
/// arrow ("→ Calendar" on This week for you, "→ Your profile" on Continue
/// watching). Its ghost is the same capsule, its label sizing the box unseen.
struct HeaderLinkButton: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            CapsuleLabel(verbatim: title, glyph: .arrowRight16, size: .sm)
        }
        .buttonStyle(.borderedCapsule(.sm))
    }
}

/// `HeaderLinkButton` still to come: a flat ghost in the real one's box.
struct HeaderLinkGhost: View {
    let title: String

    var body: some View {
        HeaderLinkButton(title: title) {}
            .ghostFace(Capsule())
    }
}
