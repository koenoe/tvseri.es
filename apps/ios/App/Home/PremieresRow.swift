import Core
import SwiftUI

/// Premieres (Home · every other section, 4; the web's `PremieresRow`): a
/// rail of tickets at a fixed width. Open wide 423 with the fold's 40
/// between them, so the first two sit in the two panes (the board); held
/// tall 423, 12 apart (Signed out · Home first); closed the web's phone
/// ticket, 328 or narrower so the next one still peeks 12 past the gap.
struct PremieresRow: View {
    let items: [Home.Tile]

    @Environment(\.pose) private var pose
    @State private var width: CGFloat = 0

    var body: some View {
        EdgeRow(spacing: pose == .wide ? Spacing.foldGap : pose.gutter) {
            ForEach(items) { tile in
                PremiereTicket(tile: tile)
                    .frame(width: ticketWidth)
            }
        }
        // The row's own width from its leading edge, as the web's `100vw`.
        .onGeometryChange(for: CGFloat.self) { proxy in
            proxy.size.width - proxy.safeAreaInsets.leading
        } action: { width = $0 }
    }

    /// `TICKET_WIDTH`: 423 open (the boards), min(328, width − 32 − 24) closed.
    private var ticketWidth: CGFloat {
        guard pose == .closed else { return 423 }
        let room = max(0, width - Spacing.page - Spacing.s24)
        return width > 0 ? min(328, room) : 328
    }
}
