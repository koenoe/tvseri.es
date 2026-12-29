import SwiftUI
import UIKit

/// A custom row on the tall Duo's status line follows UIKit's top bar.
/// The clock itself isn't a camera occlusion, and statusBarFrame spans the bar.
struct TopBarTrailingInset: UIViewRepresentable {
    @Binding var inset: CGFloat

    /// Keep the system items' usual clearance until layout. With capture
    /// active the clock's blur reaches 179 pt in from the trailing edge.
    static let normal: CGFloat = 143

    static func clearance(bar: CGFloat, captured: Bool) -> CGFloat {
        max(bar, captured ? 179 + Spacing.s8 : normal)
    }

    func makeUIView(context: Context) -> Reader {
        let view = Reader()
        view.isUserInteractionEnabled = false
        return view
    }

    func updateUIView(_ view: Reader, context: Context) {
        view.report = { inset = $0 }
        view.setNeedsLayout()
    }

    final class Reader: UIView {
        var report: ((CGFloat) -> Void)?
        private var last: CGFloat?

        override func layoutSubviews() {
            super.layoutSubviews()
            guard let window else { return }
            // During a fold the outer display's vertical bar can still
            // report its camera and insets on the inner display's row.
            let region = LayoutRegion.bar(onEdge: NSDirectionalRectEdge.top, extent: bounds.height)
            let trailing = window.traitCollection.verticalBarEdge == .unspecified
                ? window.directionalEdgeInsets(for: region).trailing : 0
            guard trailing != last else { return }
            last = trailing
            Task { @MainActor [report] in report?(trailing) }
        }
    }
}
