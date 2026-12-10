import Testing
import UIKit

/// A page's snapshots a screen at a time (the series and person pages'):
/// its vertical scroll view scrolled from the top to the foot, each screen
/// drawn once its pictures have faded in, then laid into one picture.
@MainActor
enum PageScroll {
    /// The page's vertical scroll view, a screen at a time from the top to
    /// the foot, each drawn once its pictures have faded in.
    /// `scrollView` names the page's own scroll where it is narrower than
    /// the window (a page in the Library's detail column).
    static func screens(of window: UIWindow, scrollView: UIScrollView? = nil) async throws -> [(offset: CGFloat, image: UIImage)] {
        // A page shorter than the screen (a sparse person) is one screen.
        guard let scroll = scrollView ?? pageScrollView(in: window) else {
            return [(0, SnapshotWindow.draw(window))]
        }
        let top = -scroll.adjustedContentInset.top
        let bottom = max(top, scroll.contentSize.height + scroll.adjustedContentInset.bottom - scroll.bounds.height)
        var offsets: [CGFloat] = []
        var offset = top
        while offset < bottom {
            offsets.append(offset)
            offset += scroll.bounds.height
        }
        offsets.append(bottom)
        var screens: [(offset: CGFloat, image: UIImage)] = []
        for offset in offsets {
            scroll.setContentOffset(CGPoint(x: scroll.contentOffset.x, y: offset), animated: false)
            try await Task.sleep(for: .seconds(1))
            screens.append((offset - top, SnapshotWindow.draw(window)))
        }
        return screens
    }

    private static func pageScrollView(in view: UIView) -> UIScrollView? {
        var best: UIScrollView?
        var queue = [view]
        while !queue.isEmpty {
            let next = queue.removeFirst()
            if let scroll = next as? UIScrollView,
               scroll.contentSize.height > scroll.bounds.height,
               scroll.bounds.width >= view.bounds.width * 0.9,
               scroll.contentSize.height > (best?.contentSize.height ?? 0) {
                best = scroll
            }
            queue.append(contentsOf: next.subviews)
        }
        return best
    }

    /// The screens laid at their offsets, later ones over earlier ones.
    static func stitch(_ screens: [(offset: CGFloat, image: UIImage)], width: CGFloat) -> UIImage {
        let height = (screens.last.map { $0.offset + $0.image.size.height }) ?? 0
        return UIGraphicsImageRenderer(size: CGSize(width: width, height: height)).image { _ in
            for screen in screens {
                screen.image.draw(at: CGPoint(x: 0, y: screen.offset))
            }
        }
    }
}
