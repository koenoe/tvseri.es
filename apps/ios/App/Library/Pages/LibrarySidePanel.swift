import SwiftUI

extension View {
    /// The closed Library's menu: it slides in from the leading edge over
    /// the page, as Mail's sidebar does, from the menu button
    /// (`LibraryPanelButton`), and closes on a pick (the menu's choice puts
    /// it away) or a tap outside. Held tall and open wide the split view's
    /// sidebar holds the menu instead.
    func librarySidePanel<Panel: View>(
        isOpen: Binding<Bool>,
        @ViewBuilder panel: @escaping () -> Panel
    ) -> some View {
        modifier(LibrarySidePanel(isOpen: isOpen, panel: panel))
    }
}

private struct LibrarySidePanel<Panel: View>: ViewModifier {
    @Binding var isOpen: Bool
    @ViewBuilder let panel: () -> Panel

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private static var width: CGFloat { 320 }

    func body(content: Content) -> some View {
        content
            .overlay {
                if isOpen {
                    Color.black.opacity(0.45)
                        .ignoresSafeArea()
                        .onTapGesture { isOpen = false }
                        .accessibilityHidden(true)
                        .transition(.opacity)
                }
            }
            .overlay(alignment: .leading) {
                if isOpen {
                    panel()
                        .frame(width: Self.width)
                        .frame(maxHeight: .infinity)
                        .background(Color(.ground).ignoresSafeArea())
                        .shadow(color: .black.opacity(0.45), radius: 24, x: 8)
                        .transition(reduceMotion ? .opacity : .move(edge: .leading))
                        .accessibilityAddTraits(.isModal)
                        .accessibilityAction(.escape) { isOpen = false }
                }
            }
            .animation(reduceMotion ? .easeOut(duration: 0.2) : .snappy(duration: 0.28), value: isOpen)
    }
}
