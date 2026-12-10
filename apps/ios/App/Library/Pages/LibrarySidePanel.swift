import SwiftUI

extension View {
    /// A page's side panel (Calendar's month, History's months): it slides in
    /// from the leading edge over the page from a leading toolbar button, as
    /// the hub's sidebar does, and closes on a pick (the panel sets `isOpen`
    /// false) or a tap outside. Closed only: open wide and held tall the
    /// split view's sidebar holds the panel instead (`librarySidebarHostsPanel`).
    func librarySidePanel<Panel: View>(
        _ title: String,
        isOpen: Binding<Bool>,
        toolbarButton: Bool = true,
        @ViewBuilder panel: @escaping () -> Panel
    ) -> some View {
        modifier(LibrarySidePanel(title: title, isOpen: isOpen, toolbarButton: toolbarButton, panel: panel))
    }
}

private struct LibrarySidePanel<Panel: View>: ViewModifier {
    let title: String
    @Binding var isOpen: Bool
    /// The leading bar button; off where the page has its own trigger.
    let toolbarButton: Bool
    @ViewBuilder let panel: () -> Panel

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.librarySidebarHostsPanel) private var sidebarHostsPanel
    @Environment(\.legibilityWeight) private var legibility

    private static var width: CGFloat { 320 }

    @ViewBuilder
    func body(content: Content) -> some View {
        if sidebarHostsPanel {
            content
        } else {
            sliding(content)
        }
    }

    private func sliding(_ content: Content) -> some View {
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
                if toolbarButton {
                    ToolbarItem(placement: .topBarLeading) {
                        Button {
                            isOpen.toggle()
                        } label: {
                            // The app's glyph set has no sidebar mark: the
                            // month grid's glyph says what slides in.
                            Label {
                                Text(title)
                            } icon: {
                                Glyph.calendarDays18.systemImage(bold: legibility == .bold)
                            }
                        }
                        .accessibilityAddTraits(isOpen ? .isSelected : [])
                    }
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
