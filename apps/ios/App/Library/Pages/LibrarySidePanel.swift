import SwiftUI

extension View {
    /// A page's side panel (Calendar's month grid): it slides in from the
    /// leading edge over the page from a leading toolbar button marked with
    /// `glyph` (what slides in: the app's glyph set has no sidebar mark), as
    /// the hub's sidebar does, and closes on a pick (the panel sets `isOpen`
    /// false) or a tap outside. Closed only: open wide and held tall the
    /// split view's sidebar holds the panel instead (`librarySidebarHostsPanel`).
    func librarySidePanel<Panel: View>(
        _ title: String,
        glyph: Glyph,
        isOpen: Binding<Bool>,
        toolbarButton: Bool = true,
        scrolls: Bool = true,
        @ViewBuilder panel: @escaping () -> Panel
    ) -> some View {
        modifier(LibrarySidePanel(title: title, glyph: glyph, isOpen: isOpen, toolbarButton: toolbarButton, scrolls: scrolls, panel: panel))
    }
}

private struct LibrarySidePanel<Panel: View>: ViewModifier {
    let title: String
    let glyph: Glyph
    @Binding var isOpen: Bool
    /// The leading bar button; off where the page has its own trigger.
    let toolbarButton: Bool
    /// Off for a panel that scrolls and insets itself (the Library's menu).
    let scrolls: Bool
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
                            Label {
                                Text(title)
                            } icon: {
                                glyph.systemImage(bold: legibility == .bold)
                            }
                        }
                        .accessibilityAddTraits(isOpen ? .isSelected : [])
                        .accessibilityIdentifier("side-panel-toggle")
                    }
                }
            }
            .sensoryFeedback(.selection, trigger: isOpen)
    }

    @ViewBuilder
    private var surface: some View {
        if scrolls {
            ScrollView {
                panel()
                    .padding(EdgeInsets(top: Spacing.s24, leading: Spacing.s12, bottom: Spacing.s24, trailing: Spacing.s12))
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
        } else {
            panel()
        }
    }

    private func close() {
        isOpen = false
    }
}
