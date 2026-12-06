import SwiftUI

extension View {
    /// Open wide, a leading block stops at the fold band, so a button never
    /// straddles the fold (TOKENS.md §2: content 32–455, the band 455–495).
    /// Closed and held tall it keeps its own width.
    func endsBeforeFold() -> some View {
        modifier(EndsBeforeFold())
    }
}

private struct EndsBeforeFold: ViewModifier {
    /// The band's leading edge in this view's space; `nil` with no vertical
    /// fold beside it.
    @State private var foldStart: CGFloat?

    func body(content: Content) -> some View {
        content
            .frame(maxWidth: foldStart ?? .infinity, alignment: .leading)
            .onGeometryChange(for: CGFloat?.self) { proxy in
                // The band counts flat open too: the boards keep fixed
                // controls out of it in every open-wide layout.
                proxy.reservedRegions(kind: .division, options: .includeInactive)
                    .first { $0.frame.height > $0.frame.width && $0.frame.minX > 0 }
                    .map(\.frame.minX)
            } action: { foldStart = $0 }
    }
}
