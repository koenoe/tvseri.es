import SwiftUI

/// A held-tall sheet sized to its content (DESIGN.md, Sheets): the content
/// measures itself (`measuresSheetContent`) and the sheet takes a height
/// detent of that plus its bar. Each sheet keeps its own detent rules
/// (whether it also grows to `.large`, what it shows before a measure).
enum FittedSheet {
    /// The sheet's grabber and inline title bar above its content.
    static let barHeight: CGFloat = 66

    /// The detent that holds `content` points of content under the bar.
    static func detent(content: CGFloat) -> PresentationDetent {
        .height(content + barHeight)
    }
}

extension View {
    /// Writes this view's height into `height` (none: measures for no one).
    /// Only a move of a point or more counts: the height resizes the sheet,
    /// and a sub-point write would send the layout round again for good.
    func measuresSheetContent(_ height: Binding<CGFloat>?) -> some View {
        onGeometryChange(for: CGFloat.self) { $0.size.height } action: { next in
            guard let height, height.wrappedValue.movedPastAPoint(to: next) else { return }
            height.wrappedValue = next
        }
    }
}

extension CGFloat {
    /// Whether `next` is a point or more away: a real change, not the
    /// rounding of a fractional layout.
    func movedPastAPoint(to next: CGFloat) -> Bool {
        abs(next - self) >= 1
    }
}
