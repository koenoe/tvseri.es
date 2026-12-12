import SwiftUI
import UIKit

/// The synopsis sheet's text column, measured on the page before Read more
/// is tapped: where the page's text starts in the window, the width it
/// runs (the page's column, no wider than the system's readable width) and
/// the synopsis' height at that width. The sheet presents at that height
/// from its first frame (no fitted detent sizes an iPhone sheet: the
/// iOS 27 SDK's `presentationSizing` acts only on form and page sheets).
nonisolated struct SynopsisColumn: Equatable, Sendable {
    var minX: CGFloat
    var width: CGFloat
    var height: CGFloat
}

/// The hidden measure, in the hero's column: the synopsis laid out as the
/// sheet will lay it out (`SynopsisParagraphs`) at the column's width or
/// the readable width (UIKit's `readableContentGuide` for the window,
/// which follows Dynamic Type), whichever is narrower, written to the
/// page's `SynopsisColumn`.
struct SynopsisProbe: View {
    let text: String
    @Binding var measured: SynopsisColumn?

    @Environment(\.windowSize) private var windowSize
    @State private var column: CGFloat = 0
    @State private var readable: CGFloat = .infinity

    var body: some View {
        Color.clear
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { column = $0 }
            .overlay(alignment: .topLeading) {
                ReadableWidth { readable = $0 }
                    .frame(width: windowSize.width, height: 1)
                    .hidden()
            }
            .overlay(alignment: .topLeading) {
                if column > 0 {
                    SynopsisParagraphs(text: text)
                        .frame(width: min(column, readable), alignment: .leading)
                        .fixedSize(horizontal: false, vertical: true)
                        .hidden()
                        .onGeometryChange(for: SynopsisColumn.self) { proxy in
                            let frame = proxy.frame(in: .global)
                            return SynopsisColumn(minX: frame.minX, width: frame.width, height: frame.height)
                        } action: { measured = $0 }
                }
            }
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
