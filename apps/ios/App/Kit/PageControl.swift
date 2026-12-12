import SwiftUI
import UIKit

/// The app's one set of page dots: Apple's `UIPageControl` with a progress
/// object, so the current dot is the pill Apple TV's hero draws (the web's
/// dots copy it). Native size, its own 44 pt target, a tap on either side
/// and VoiceOver come with the control. `page` binds both ways: a tap or
/// VoiceOver adjustment pages the deck, a swipe moves the dots. With `autoAdvance` the pill
/// fills over that time and then asks to move on (`onAdvance`); without it,
/// or paused, the pill is solid.
struct PageControl: UIViewRepresentable {
    let count: Int
    @Binding var page: Int
    /// How long a page stays before the deck moves on; `nil` for none.
    var autoAdvance: TimeInterval?
    /// Holds the timer, as a touch on the deck does (the pill stays where it is).
    var paused = false
    /// A new value starts the current page's countdown from zero (the
    /// deck came back into view).
    var run = 0
    var onAdvance: (Int) -> Void = { _ in }

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> UIPageControl {
        let control = UIPageControl()
        control.backgroundStyle = .minimal
        // No scrubbing with the minimal style, which gives it no feedback
        // (HIG Page controls: "Avoid supporting the scrubber when you use
        // the minimal background style"); a tap still pages.
        control.allowsContinuousInteraction = false
        control.hidesForSinglePage = true
        // The web's steps: the current dot white, the others white at 36%.
        control.currentPageIndicatorTintColor = .white
        control.pageIndicatorTintColor = UIColor.white.withAlphaComponent(0.36)
        control.addTarget(context.coordinator, action: #selector(Coordinator.changed(_:)), for: .valueChanged)
        control.setContentHuggingPriority(.required, for: .horizontal)
        control.setContentCompressionResistancePriority(.required, for: .horizontal)
        return control
    }

    func updateUIView(_ control: UIPageControl, context: Context) {
        context.coordinator.parent = self
        control.numberOfPages = count
        if control.currentPage != page {
            control.currentPage = page
        }
        if let autoAdvance {
            let timer = control.progress as? UIPageControlTimerProgress ?? {
                let timer = UIPageControlTimerProgress(preferredDuration: autoAdvance)
                timer.resetsToInitialPageAfterEnd = true
                timer.delegate = context.coordinator
                control.progress = timer
                return timer
            }()
            if context.coordinator.run != run {
                context.coordinator.run = run
                timer.currentProgress = 0
            }
            if paused, timer.isRunning {
                timer.pauseTimer()
            } else if !paused, !timer.isRunning {
                timer.resumeTimer()
            }
        } else if control.progress == nil || control.progress is UIPageControlTimerProgress {
            // The pill's shape without a countdown: solid.
            let solid = UIPageControlProgress()
            solid.currentProgress = 1
            control.progress = solid
        }
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UIPageControl, context: Context) -> CGSize? {
        uiView.intrinsicContentSize
    }

    final class Coordinator: NSObject, UIPageControlTimerProgressDelegate {
        var parent: PageControl
        var run = 0

        init(_ parent: PageControl) {
            self.parent = parent
            run = parent.run
        }

        @objc func changed(_ control: UIPageControl) {
            parent.page = control.currentPage
        }

        func pageControlTimerProgress(_ progress: UIPageControlTimerProgress, shouldAdvanceToPage page: Int) -> Bool {
            parent.onAdvance(page)
            return true
        }
    }
}
