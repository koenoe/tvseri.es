import SwiftUI
import UIKit

/// A view's frame in its window, read when asked rather than tracked:
/// `onGeometryChange(.global)` on a button in a scroll view runs on every
/// scroll frame, while a button that morphs a popover out of itself only
/// needs its frame at the tap.
@MainActor
final class WindowFrameReader {
    fileprivate weak var view: UIView?

    /// The frame in window (SwiftUI `.global`) coordinates; zero off screen.
    var frame: CGRect {
        guard let view, view.window != nil else { return .zero }
        return view.convert(view.bounds, to: nil)
    }
}

extension View {
    /// Lets `reader` find this view's frame on demand, while `enabled`.
    /// Only the probe behind the view comes and goes; the view keeps its
    /// identity.
    func windowFrame(_ reader: WindowFrameReader, enabled: Bool = true) -> some View {
        background {
            if enabled {
                WindowFrameProbe(reader: reader)
            }
        }
    }
}

/// An empty UIKit view laid out with the SwiftUI view it backs.
struct WindowFrameProbe: UIViewRepresentable {
    var reader: WindowFrameReader?
    var identifier: String?

    func makeUIView(context: Context) -> UIView {
        let view = UIView()
        view.isUserInteractionEnabled = false
        view.isAccessibilityElement = false
        reader?.view = view
        return view
    }

    func updateUIView(_ view: UIView, context: Context) {
        reader?.view = view
        view.accessibilityIdentifier = identifier
    }
}
