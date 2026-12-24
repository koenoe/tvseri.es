import SwiftUI

/// A ticket's outline (Guide · Components, Ticket; the boards' `k-ticket`):
/// r12, with a 14 pt notch at either end of the tear between the stub and the
/// body, so the ground shows through as on a torn-off stub.
nonisolated struct TicketShape: Shape {
    /// The stub's width, or its height over a body torn off under it.
    var stub: CGFloat = 78
    /// How much of the ticket's foot is torn, under a whole picture
    /// (Premieres); all of it by default.
    var foot: CGFloat?
    var tear = Axis.vertical

    func path(in rect: CGRect) -> Path {
        let torn = foot.map { CGRect(x: rect.minX, y: rect.maxY - $0, width: rect.width, height: $0) } ?? rect
        let ends = switch tear {
        case .vertical: [CGPoint(x: torn.minX + stub, y: torn.minY), CGPoint(x: torn.minX + stub, y: torn.maxY)]
        case .horizontal: [CGPoint(x: torn.minX, y: torn.minY + stub), CGPoint(x: torn.maxX, y: torn.minY + stub)]
        }
        let notch: CGFloat = 7
        var notches = Path()
        for end in ends {
            notches.addEllipse(in: CGRect(x: end.x - notch, y: end.y - notch, width: notch * 2, height: notch * 2))
        }
        if foot != nil {
            notches = notches.intersection(Path(torn))
        }
        return Path(roundedRect: rect, cornerRadius: 12).subtracting(notches)
    }
}
