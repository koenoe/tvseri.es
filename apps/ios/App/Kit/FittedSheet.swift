import SwiftUI

/// A held-tall sheet sized to its content (DESIGN.md, Sheets): the content
/// measures itself (`measuresSheetContent`), the sheet its bar
/// (`measuresSheetBar`), and it takes a height detent of the two; the
/// system adds the bottom safe area under it. Each sheet keeps its own
/// detent rules (whether it also grows to `.large`, what it shows before a
/// measure).
enum FittedSheet {
    /// The bar before the sheet has measured its own: the Duo's, its
    /// grabber band (16) and inline title bar (58), in every pose. The bar
    /// is the device's, so it's measured: an iPhone 18 Pro's is 70. A
    /// constant 66 left every fitted sheet on the Duo 8 short (16 Dec).
    static let barEstimate: CGFloat = 74

    /// The detent that holds `content` points of content under `bar`.
    static func detent(content: CGFloat, bar: CGFloat) -> PresentationDetent {
        .height(content + bar)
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
        // Where the content sits in its sheet, for `FittedSheetTests`.
        .recordsSnapshotFrame("fitted-sheet-content")
    }

    /// Writes the bar over the sheet's content (its grabber band and title
    /// bar: the top safe area) into `bar`. On the root view of the sheet's
    /// `NavigationStack`. A sheet not yet laid out (no bar) writes nothing.
    func measuresSheetBar(_ bar: Binding<CGFloat>) -> some View {
        onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.top } action: { next in
            guard next > 0, bar.wrappedValue.movedPastAPoint(to: next) else { return }
            bar.wrappedValue = next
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
