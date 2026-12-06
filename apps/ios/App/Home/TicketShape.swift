import SwiftUI

/// A ticket's outline (Guide · Components, Ticket; the boards' `k-ticket`):
/// r12, with a 14 pt notch top and bottom where the stub meets the body, so
/// the ground shows through as on a torn-off stub.
nonisolated struct TicketShape: Shape {
    /// The stub's width: the notches sit on its edge.
    var stub: CGFloat = 78

    func path(in rect: CGRect) -> Path {
        let notch: CGFloat = 7
        let body = Path(roundedRect: rect, cornerRadius: 12)
        var notches = Path()
        notches.addEllipse(in: CGRect(x: rect.minX + stub - notch, y: rect.minY - notch, width: notch * 2, height: notch * 2))
        notches.addEllipse(in: CGRect(x: rect.minX + stub - notch, y: rect.maxY - notch, width: notch * 2, height: notch * 2))
        return body.subtracting(notches)
    }
}
