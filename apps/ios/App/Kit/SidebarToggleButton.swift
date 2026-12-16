import SwiftUI

/// The one button that puts a sidebar away and brings it back: the
/// Library's menu (`LibraryPanelButton`) and Settings' list open wide. Its
/// words, glyph, haptic and motion are the same wherever a sidebar is, so
/// VoiceOver names it alike and the column moves alike.
struct SidebarToggleButton: View {
    let shown: Bool
    let toggle: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Button {
            withAnimation(reduceMotion ? nil : .default) { toggle() }
        } label: {
            Label(shown ? .libraryPanelHide : .libraryPanelShow, glyph: .panelLeft22, bold: legibility == .bold)
        }
        .accessibilityIdentifier("side-panel-toggle")
        .sensoryFeedback(.selection, trigger: shown)
    }
}

/// How a sidebar column comes and goes when its button is pressed: from
/// the leading edge, on the Library's curve (a fold swaps it at once)
enum SidebarMotion {
    static func animation(reduceMotion: Bool) -> Animation {
        reduceMotion ? .easeOut(duration: 0.2) : .snappy(duration: 0.28)
    }

    static func transition(reduceMotion: Bool) -> AnyTransition {
        reduceMotion ? .opacity : .move(edge: .leading)
    }
}
