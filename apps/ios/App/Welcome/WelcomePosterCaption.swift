import SwiftUI

/// A poster tile's caption: the title over its subline (the service a
/// suggestion is on), one line each. The ghost tile draws the same box in
/// bars, with the subline's bar where its grid's tiles carry one
/// (`WelcomePosterGhostGrid.subline`), so no tile moves as its page lands.
struct WelcomePosterCaption: View {
    enum Content {
        case words(title: String, subline: String?)
        /// Still to come: the title's bar, and the subline's when the
        /// grid's tiles have one.
        case ghost(subline: Bool)
    }

    let content: Content

    /// Poster to caption: 8 closed, 10 from 768 (the web's `gap-2` / `gap-2.5`).
    static func gap(for pose: Pose) -> CGFloat {
        pose == .closed ? Spacing.s8 : 10
    }

    /// Title to subline.
    static let lineGap = Spacing.s2

    var body: some View {
        VStack(alignment: .leading, spacing: Self.lineGap) {
            switch content {
            case let .words(title, subline):
                Text(verbatim: title)
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                if let subline, !subline.isEmpty {
                    Text(verbatim: subline)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            case let .ghost(subline):
                GhostLine(.tileTitle, width: .fraction(0.75))
                if subline {
                    GhostLine(.meta, width: .fraction(0.5))
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
