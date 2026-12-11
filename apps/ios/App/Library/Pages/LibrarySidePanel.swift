import SwiftUI

extension View {
    /// The Library's menu sliding in from the leading edge over the page, as
    /// Mail's sidebar does, from the menu button (`LibraryPanelButton`): a
    /// pick puts it away, and so does a tap outside it or escape. Closed
    /// for a member's, and held tall (a split view can't be pushed, so
    /// their Library draws its own overlay). The menu is on the sidebar's
    /// card in every pose (owner, 11 Dec: one look, only the width differs).
    func librarySidePanel<Panel: View>(
        isOpen: Binding<Bool>,
        width: CGFloat,
        @ViewBuilder panel: () -> Panel
    ) -> some View {
        libraryMenuScrim(isOpen: isOpen)
            .libraryMenuPanel(isOpen: isOpen, width: width, panel: panel)
    }

    /// The dim over the page while the menu slides over it; a tap on it
    /// puts the menu away.
    func libraryMenuScrim(isOpen: Binding<Bool>) -> some View {
        modifier(LibraryMenuScrim(isOpen: isOpen))
    }

    /// The menu's card sliding in from the leading edge, the one thing in
    /// reach while it shows (VoiceOver stays in it, escape closes it).
    /// Yours closed is drawn over the tab view by the shell
    /// (`LibraryClosedMenu`), apart from the page's dim.
    func libraryMenuPanel<Panel: View>(
        isOpen: Binding<Bool>,
        width: CGFloat,
        @ViewBuilder panel: () -> Panel
    ) -> some View {
        modifier(LibraryMenuPanel(isOpen: isOpen, width: width, panel: panel()))
    }
}

/// The side panel's motion: a snappy slide, a fade under Reduce Motion.
private func sidePanelAnimation(reduceMotion: Bool) -> Animation {
    reduceMotion ? .easeOut(duration: 0.2) : .snappy(duration: 0.28)
}

private struct LibraryMenuScrim: ViewModifier {
    @Binding var isOpen: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .overlay {
                if isOpen {
                    DismissScrim(opacity: 0.45) { isOpen = false }
                        .transition(.opacity)
                }
            }
            .animation(sidePanelAnimation(reduceMotion: reduceMotion), value: isOpen)
    }
}

private struct LibraryMenuPanel<Panel: View>: ViewModifier {
    @Binding var isOpen: Bool
    let width: CGFloat
    let panel: Panel

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .overlay(alignment: .leading) {
                if isOpen {
                    surfaced
                        .background(alignment: .trailing) { LibrarySidePanelEdge() }
                        .transition(reduceMotion ? .opacity : .move(edge: .leading))
                        .accessibilityAddTraits(.isModal)
                        .accessibilityAction(.escape) { isOpen = false }
                }
            }
            .animation(sidePanelAnimation(reduceMotion: reduceMotion), value: isOpen)
    }

    private var surfaced: some View {
        panel
            .librarySidebar()
            .frame(width: width)
            .frame(maxHeight: .infinity)
    }
}

/// The shade the panel casts on the page beside it, drawn as a fixed
/// gradient rather than a live shadow so the slide stays a plain move:
/// the falloff of the black/45, radius 24, x 8 shadow it replaces, sampled
/// from a render.
private struct LibrarySidePanelEdge: View {
    private static let width: CGFloat = 60

    private static let gradient = LinearGradient(
        stops: [
            .init(color: .black.opacity(0.23), location: 0),
            .init(color: .black.opacity(0.18), location: 8 / 60),
            .init(color: .black.opacity(0.133), location: 16 / 60),
            .init(color: .black.opacity(0.091), location: 24 / 60),
            .init(color: .black.opacity(0.056), location: 32 / 60),
            .init(color: .black.opacity(0.031), location: 40 / 60),
            .init(color: .black.opacity(0.012), location: 48 / 60),
            .init(color: .black.opacity(0), location: 1),
        ],
        startPoint: .leading,
        endPoint: .trailing
    )

    var body: some View {
        Self.gradient
            .frame(width: Self.width)
            .offset(x: Self.width)
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
