import SwiftUI

extension View {
    /// A page's side panel (Calendar's month, History's months): it slides in
    /// from the leading edge over the page from a leading toolbar button, as
    /// the hub's sidebar does, and closes on a pick (the panel sets `isOpen`
    /// false) or a tap outside. Open wide too: there the page is the split
    /// view's detail beside the hub menu, too narrow for a panel beside it.
    func librarySidePanel<Panel: View>(
        _ title: String,
        isOpen: Binding<Bool>,
        @ViewBuilder panel: @escaping () -> Panel
    ) -> some View {
        modifier(LibrarySidePanel(title: title, isOpen: isOpen, panel: panel))
    }
}

private struct LibrarySidePanel<Panel: View>: ViewModifier {
    let title: String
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
                        .onTapGesture { close() }
                        .accessibilityHidden(true)
                        .transition(.opacity)
                }
            }
            .overlay(alignment: .leading) {
                if isOpen {
                    surface
                        .frame(width: Self.width)
                        .frame(maxHeight: .infinity)
                        .background(Color(.ground).ignoresSafeArea())
                        .shadow(color: .black.opacity(0.45), radius: 24, x: 8)
                        .transition(reduceMotion ? .opacity : .move(edge: .leading))
                        .accessibilityAddTraits(.isModal)
                        .accessibilityAction(.escape) { close() }
                }
            }
            .animation(reduceMotion ? .easeOut(duration: 0.2) : .snappy(duration: 0.28), value: isOpen)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button {
                        isOpen.toggle()
                    } label: {
                        Label(title, systemImage: "sidebar.leading")
                    }
                    .accessibilityAddTraits(isOpen ? .isSelected : [])
                }
            }
            .sensoryFeedback(.selection, trigger: isOpen)
    }

    private var surface: some View {
        ScrollView {
            panel()
                .padding(EdgeInsets(top: Spacing.s24, leading: Spacing.s12, bottom: Spacing.s24, trailing: Spacing.s12))
        }
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize)
    }

    private func close() {
        isOpen = false
    }
}
