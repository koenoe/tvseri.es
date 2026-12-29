import SwiftUI
import UIKit

/// The synopsis sheet's text column, measured on the page before Read more
/// is tapped: where the page's text starts in the window, the width it
/// runs (no wider than the system's readable width).
nonisolated struct SynopsisColumn: Equatable, Sendable {
    var minX: CGFloat
    var width: CGFloat
}

/// The page's column capped to UIKit's readable width at this type size.
struct SynopsisProbe: View {
    @Binding var measured: SynopsisColumn?

    @Environment(\.windowSize) private var windowSize
    @State private var readable: CGFloat = .infinity

    var body: some View {
        Color.clear
            .overlay(alignment: .topLeading) {
                ReadableWidth { readable = $0 }
                    .frame(width: windowSize.width, height: 1)
                    .hidden()
            }
            .onGeometryChange(for: SynopsisColumn.self) { [readable] proxy in
                let frame = proxy.frame(in: .global)
                return SynopsisColumn(minX: frame.minX, width: min(frame.width, readable))
            } action: { measured = $0 }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

/// The width of UIKit's readable content guide for a view of the window's
/// width: one column of text, sized by the reader's text size, inside the
/// system's layout margins.
private struct ReadableWidth: UIViewRepresentable {
    let report: (CGFloat) -> Void

    func makeUIView(context: Context) -> Reader {
        let view = Reader()
        view.report = report
        return view
    }

    func updateUIView(_ view: Reader, context: Context) {
        view.report = report
    }

    final class Reader: UIView {
        var report: ((CGFloat) -> Void)?
        private var last: CGFloat = 0

        override init(frame: CGRect) {
            super.init(frame: frame)
            insetsLayoutMarginsFromSafeArea = false
            isHidden = true
            // The readable width follows the reader's text size.
            registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (view: Reader, _) in
                view.setNeedsLayout()
            }
        }

        @available(*, unavailable)
        required init?(coder: NSCoder) { nil }

        override func layoutSubviews() {
            super.layoutSubviews()
            send()
        }

        private func send() {
            let width = readableContentGuide.layoutFrame.width
            guard width > 0, width != last else { return }
            last = width
            let report = report
            Task { @MainActor in report?(width) }
        }
    }
}
