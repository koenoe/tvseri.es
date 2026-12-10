import SwiftUI

/// The sidebar's look at the approved glass level (`L-hub-refined` v1,
/// owner, 9 Dec): the column is the page's ground, never the system's grey
/// glass (system glass stays on the tab bar and round buttons), and the menu
/// or a page's panel sits on one dark frosted panel inset from it: rgba(30
/// 30 32 / 0.72), a white hairline and a top sheen, rounded 24. Rows on it
/// stay flat (no glass rows).
struct LibrarySidebarSurface: ViewModifier {
    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: 24, style: .continuous)
        content
            .padding(Spacing.s8)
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
                    .padding(Spacing.s8)
                    .accessibilityHidden(true)
            }
            .background(Color(.ground).ignoresSafeArea())
    }

    /// Open wide, the Library's sidebar: the system's width on iPhone, which
    /// a split view keeps whatever column width it is asked for (431 was
    /// asked and ignored; owner 10 Dec). Discover open wide has no panel.
    static let systemSidebarWidth: CGFloat = 320

    /// Held tall, the menu sliding over the page: about 60% of it, as Mail's.
    static let slideOverColumn: CGFloat = 400
    /// The navigation bar a split view's column keeps above its content held
    /// tall and open wide on the Duo (iOS 27; measured 10 Dec): what a
    /// member's Library, a pushed page without one, keeps clear to start
    /// where yours does. `theirLibraryLinesUpWithYours` fails if the system's
    /// bar changes.
    static let columnBarHeight: CGFloat = 58

    static let panel = Color(.sRGB, red: 30 / 255, green: 30 / 255, blue: 32 / 255, opacity: 0.72)
}
