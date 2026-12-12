import SwiftUI

/// The dim behind an overlay: it blocks the page under it, and a tap on it
/// closes the overlay. Without a `label` VoiceOver skips it, so the
/// overlay's own Close (and its escape action) is the one way out; with
/// one it is a Close button of its own, for overlays that have none.
struct DismissScrim: View {
    let opacity: Double
    var color: Color = .black
    var label: LocalizedStringResource?
    let onClose: () -> Void

    var body: some View {
        color.opacity(opacity)
            .ignoresSafeArea()
            .contentShape(.rect)
            .onTapGesture(perform: onClose)
            .modifier(DismissScrimAccessibility(label: label))
    }
}

private struct DismissScrimAccessibility: ViewModifier {
    let label: LocalizedStringResource?

    func body(content: Content) -> some View {
        if let label {
            content
                .accessibilityAddTraits(.isButton)
                .accessibilityLabel(Text(label))
        } else {
            content.accessibilityHidden(true)
        }
    }
}
