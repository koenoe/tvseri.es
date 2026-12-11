import SwiftUI

extension View {
    /// The Library's menu sliding in from the leading edge over the page, as
    /// Mail's sidebar does, from the menu button (`LibraryPanelButton`): a
    /// pick puts it away, and so does a tap outside it or escape. Closed for
    /// yours and a member's, and held tall for a member's (a split view
    /// can't be pushed, so their Library draws its own overlay).
    func librarySidePanel<Panel: View>(
        isOpen: Binding<Bool>,
        width: CGFloat,
        surface: LibrarySidePanelSurface,
        @ViewBuilder panel: () -> Panel
    ) -> some View {
        modifier(LibrarySidePanel(isOpen: isOpen, width: width, surface: surface, panel: panel()))
    }
}

/// What the sliding menu sits on.
enum LibrarySidePanelSurface {
    /// The page's ground, the rows flat on it: the closed menu.
    case ground
    /// The sidebar's frosted panel (`LibrarySidebarSurface`), as the split
    /// view's sidebar held tall.
    case sidebar
}

private struct LibrarySidePanel<Panel: View>: ViewModifier {
    @Binding var isOpen: Bool
    let width: CGFloat
    let surface: LibrarySidePanelSurface
    let panel: Panel

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .overlay {
                if isOpen {
                    DismissScrim(opacity: 0.45) { isOpen = false }
                        .transition(.opacity)
                }
            }
            .overlay(alignment: .leading) {
                if isOpen {
                    surfaced
                        .background(alignment: .trailing) { LibrarySidePanelEdge() }
                        .transition(reduceMotion ? .opacity : .move(edge: .leading))
                        .accessibilityAddTraits(.isModal)
                        .accessibilityAction(.escape) { isOpen = false }
                }
            }
            .animation(reduceMotion ? .easeOut(duration: 0.2) : .snappy(duration: 0.28), value: isOpen)
    }

    @ViewBuilder
    private var surfaced: some View {
        switch surface {
        case .ground:
            panel
                .frame(width: width)
                .frame(maxHeight: .infinity)
                .background(Color(.ground).ignoresSafeArea())
        case .sidebar:
            panel
                .librarySidebar()
                .frame(width: width)
                .frame(maxHeight: .infinity)
        }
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
