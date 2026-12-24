import QuartzCore
import UIKit

/// Watches a page for movement frame by frame: every display frame it reads
/// where each of the page's layers is drawn (its presentation layer, so a
/// layer mid-animation counts where it is on screen) and how far the
/// furthest one has strayed from where it was when the probe started. A page
/// that holds still reads 0 on every frame.
@MainActor
final class PageMotionProbe: NSObject {
    struct Frame {
        /// Seconds since `start()`.
        let time: CFTimeInterval
        /// How much of the window the keyboard covers on this frame.
        let keyboard: CGFloat
        /// The furthest any baseline layer has moved, in points.
        let shift: CGFloat
        /// That layer, for the report.
        let culprit: String
        /// Which way it moved.
        let dx: CGFloat
        let dy: CGFloat
        /// The page's safe area and its main scroll view's place, for a moved page's cause.
        let detail: String
    }

    private let page: UIView
    private let window: UIWindow
    private var baseline: [ObjectIdentifier: CGPoint] = [:]
    private var link: CADisplayLink?
    private var startTime: CFTimeInterval = 0
    private var keyboardFrame: CGRect = .zero
    private var observers: [NSObjectProtocol] = []
    private(set) var frames: [Frame] = []

    init(page: UIView, window: UIWindow) {
        self.page = page
        self.window = window
    }

    func start() {
        baseline = positions()
        frames = []
        startTime = CACurrentMediaTime()
        for name in [UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardWillHideNotification] {
            observers.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
                let raw = (note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue ?? .zero
                let hiding = note.name == UIResponder.keyboardWillHideNotification
                MainActor.assumeIsolated {
                    guard let self else { return }
                    self.keyboardFrame = hiding ? .zero : self.window.convert(raw, from: self.window.screen.coordinateSpace)
                }
            })
        }
        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        self.link = link
    }

    func stop() {
        link?.invalidate()
        link = nil
        observers.forEach(NotificationCenter.default.removeObserver)
        observers = []
    }

    var maxShift: CGFloat { frames.map(\.shift).max() ?? 0 }

    var worst: Frame? { frames.max { $0.shift < $1.shift } }

    /// The frames as CSV: time in ms, keyboard overlap, shift, culprit.
    var csv: String {
        (["ms,keyboard,shift,dx,dy,culprit,detail"] + frames.map {
            "\(Int(($0.time * 1000).rounded())),\($0.keyboard),\(($0.shift * 100).rounded() / 100),\($0.dx),\($0.dy),\($0.culprit),\($0.detail)"
        }).joined(separator: "\n")
    }

    @objc private func tick() {
        let now = positions()
        var shift: CGFloat = 0
        var culprit = ""
        var dx: CGFloat = 0
        var dy: CGFloat = 0
        for (id, origin) in now {
            guard let before = baseline[id] else { continue }
            let distance = max(abs(origin.x - before.x), abs(origin.y - before.y))
            if distance > shift {
                shift = distance
                culprit = names[id] ?? ""
                dx = origin.x - before.x
                dy = origin.y - before.y
            }
        }
        let insets = page.safeAreaInsets
        var detail = "safe \(insets.top) \(insets.left) \(insets.bottom) \(insets.right)"
        if let scroll = Self.largestScroll(in: page) {
            let inset = scroll.adjustedContentInset
            detail += " scroll y \(scroll.contentOffset.y) inset \(inset.top) \(inset.bottom) frame \(scroll.convert(scroll.bounds, to: window))"
        }
        let overlap = Self.overlap(keyboardFrame, in: window.bounds)
        frames.append(Frame(time: CACurrentMediaTime() - startTime, keyboard: overlap, shift: shift, culprit: culprit, dx: dx, dy: dy, detail: detail))
    }

    private var names: [ObjectIdentifier: String] = [:]

    /// The page's main scroll view: the tallest.
    static func largestScroll(in view: UIView) -> UIScrollView? {
        view.descendants(UIScrollView.self)
            .filter { $0.bounds.height > 300 }
            .max { $0.bounds.height < $1.bounds.height }
    }

    /// How much of `container` a keyboard at `keyboard` covers; one with no
    /// size isn't up.
    static func overlap(_ keyboard: CGRect, in container: CGRect) -> CGFloat {
        keyboard.isEmpty ? 0 : max(0, container.maxY - keyboard.minY)
    }

    /// Every layer under the page, by where its top-left corner is drawn in
    /// the window.
    private func positions() -> [ObjectIdentifier: CGPoint] {
        let shownRoot = window.layer.presentation()
        var result: [ObjectIdentifier: CGPoint] = [:]
        func walk(_ layer: CALayer) {
            if layer.bounds.width >= 2, layer.bounds.height >= 2, !layer.isHidden {
                let id = ObjectIdentifier(layer)
                // A layer and the window from the same tree: both as drawn,
                // or both as laid out when nothing has drawn yet.
                result[id] = if let shown = layer.presentation(), let shownRoot {
                    shown.convert(shown.bounds.origin, to: shownRoot)
                } else {
                    layer.convert(layer.bounds.origin, to: window.layer)
                }
                if names[id] == nil {
                    names[id] = "\(layer.delegate.map { String(describing: type(of: $0)) } ?? String(describing: type(of: layer)))\(Int(layer.bounds.width))x\(Int(layer.bounds.height))"
                }
            }
            layer.sublayers?.forEach(walk)
        }
        walk(page.layer)
        return result
    }
}
