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
        private var edge: NSLayoutConstraint?
        private var extent: CGFloat?
        private let marker = UILayoutGuide()

        override func layoutSubviews() {
            super.layoutSubviews()
            guard window != nil else { return }
            if extent != bounds.height {
                extent = bounds.height
                if marker.owningView == nil {
                    addLayoutGuide(marker)
                    NSLayoutConstraint.activate([
                        marker.topAnchor.constraint(equalTo: topAnchor),
                        marker.bottomAnchor.constraint(equalTo: bottomAnchor),
                        marker.trailingAnchor.constraint(equalTo: trailingAnchor),
                    ])
                }
                edge?.isActive = false
                let region = LayoutRegion.bar(onEdge: NSDirectionalRectEdge.top, extent: bounds.height)
                // Keep the system guide in the constraint graph while the
                // row is visible. Whether every live indicator moves that
                // guide still needs checking on the unfolded display.
                edge = marker.leadingAnchor.constraint(equalTo: layoutGuide(for: region).trailingAnchor)
                edge?.isActive = true
                setNeedsLayout()
                return
            }
            let trailing = traitCollection.verticalBarEdge == .unspecified
                ? marker.layoutFrame.width : 0
            guard trailing != last else { return }
            last = trailing
            Task { @MainActor [report] in report?(trailing) }
        }
    }
}
