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

    /// Open wide, Discover's lens column (its own fold layout, not a split
    /// view). The Library's sidebar there is the system's own width (320 on
    /// the Duo, owner 10 Dec), which no column width moves.
    static let wideColumn: CGFloat = 431

    /// Held tall, the menu sliding over the page: about 60% of it, as Mail's.
    static let slideOverColumn: CGFloat = 400

    static let panel = Color(.sRGB, red: 30 / 255, green: 30 / 255, blue: 32 / 255, opacity: 0.72)
}
