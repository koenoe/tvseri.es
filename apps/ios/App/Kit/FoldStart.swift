import SwiftUI

extension View {
    /// Reports where the Duo's vertical fold band starts in this view's
    /// space, or `nil` with none beside it (closed, held tall). Read it on a
    /// container whose size its content doesn't set, such as a screen's
    /// scroll view, and keep a fixed control's width short of it (TOKENS.md
    /// §2: open wide, content 32–455 and the band 455–495).
    func onFoldStart(_ action: @escaping (CGFloat?) -> Void) -> some View {
        onGeometryChange(for: CGFloat?.self) { proxy in
            // The band counts flat open too: the boards keep fixed controls
            // out of it in every open-wide layout.
            proxy.reservedRegions(kind: .division, options: .includeInactive)
                .first { $0.frame.height > $0.frame.width && $0.frame.minX > 0 }
                .map(\.frame.minX)
        } action: { action($0) }
    }
}
