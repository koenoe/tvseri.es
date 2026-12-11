import SwiftUI

/// The sidebar's look at the approved glass level (`L-hub-refined` v1): the
/// column is the page's ground, never the system's grey glass (system glass
/// stays on the tab bar and round buttons), and the menu sits on one dark
/// frosted panel inset from it: rgba(30 30 32 / 0.72), a white hairline and
/// a top sheen, rounded 24. The panel runs the window's height inside its
/// margin (owner, 11 Dec: from the top, no space above it, to the foot, no
/// row cut off), so the column's bar, with the menu button and Settings,
/// sits in its top; the rows keep to the safe area and scroll inside it.
/// Rows on it stay flat (no glass rows).
struct LibrarySidebarSurface: ViewModifier {
    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: 24, style: .continuous)
        content
            // Inside the card at its sides and foot; at its top the menu's
            // bar already clears it, so the identity sits right under the
            // bar (owner, 11 Dec).
            .padding([.horizontal, .bottom], Spacing.s8)
            .frame(maxHeight: .infinity, alignment: .top)
            .background {
                shape
                    .fill(Self.panel)
                    .overlay {
                        // The top sheen: light catching the panel's upper edge.
                        shape.fill(
                            LinearGradient(
                                colors: [.white.opacity(0.06), .clear],
                                startPoint: .top,
                                endPoint: UnitPoint(x: 0.5, y: 0.12)
                            )
                        )
                    }
                    .overlay { shape.strokeBorder(.white.opacity(0.08), lineWidth: 1) }
                    .recordsSnapshotFrame("library-sidebar-panel")
                    .padding(Spacing.s8)
                    .ignoresSafeArea(.container, edges: .vertical)
                    .accessibilityHidden(true)
            }
            .background(Color(.ground).ignoresSafeArea())
    }

    /// Open wide, the Library's sidebar, and closed, the menu sliding in: the
    /// system's width on iPhone, which a split view keeps whatever column
    /// width it is asked for (431 was asked and ignored). Discover open wide
    /// has no panel.
    static let systemSidebarWidth: CGFloat = 320

    /// Held tall, the menu sliding over the page: about 60% of it, as Mail's.
    static let slideOverColumn: CGFloat = 400

    /// The split view's sidebar column for the pose's form.
    static func column(slideOver: Bool) -> CGFloat {
        slideOver ? slideOverColumn : systemSidebarWidth
    }

    static let panel = Color(.sRGB, red: 30 / 255, green: 30 / 255, blue: 32 / 255, opacity: 0.72)
}

extension View {
    /// The Library's menu as its sidebar: on the sidebar's surface, and
    /// under the keyboard. Each split-view column is hosted on its own, so
    /// the tab's keyboard rule stops at the split view: Search's keyboard
    /// comes up over the sidebar, never into it (a row pinned at the menu's
    /// foot rode it up 261 pt open wide).
    func librarySidebar() -> some View {
        recordsSnapshotFrame("library-sidebar")
            .modifier(LibrarySidebarSurface())
            .ignoresSafeArea(.keyboard)
    }
}
