import Core
import CoreGraphics
import Testing

/// The welcome's step swipe (`WelcomeSwipe.decide`). Guards commit
/// 16529b38d, which brought the swipe back after 26957c877 removed it with
/// the rail's frame check: a deliberate horizontal swipe moves a step, and
/// a rail scroll, a focused search or a vertical drag never does.
struct WelcomeSwipeTests {
    private struct Drag {
        var translation: CGSize
        var predicted: CGSize
        var canGoBack: Bool
        var canSwipeForward: Bool
        var searchFocused: Bool
        var railBlocking: Bool
        var usernameDisabled: Bool
        var isUsername: Bool

        var action: WelcomeSwipe.Action? {
            WelcomeSwipe.decide(
                translation: translation,
                predicted: predicted,
                canGoBack: canGoBack,
                canSwipeForward: canSwipeForward,
                searchFocused: searchFocused,
                railBlocking: railBlocking,
                usernameDisabled: usernameDisabled,
                isUsername: isUsername
            )
        }

        static func random(using rng: inout SeededGenerator) -> Drag {
            func size() -> CGSize {
                CGSize(width: CGFloat.random(in: -400...400, using: &rng), height: CGFloat.random(in: -400...400, using: &rng))
            }
            return Drag(
                translation: size(),
                predicted: size(),
                canGoBack: Bool.random(using: &rng),
                canSwipeForward: Bool.random(using: &rng),
                searchFocused: Bool.random(using: &rng),
                railBlocking: Bool.random(using: &rng),
                usernameDisabled: Bool.random(using: &rng),
                isUsername: Bool.random(using: &rng)
            )
        }
    }

    private static let runs = 20_000

    private static func drags(seed: UInt64) -> [Drag] {
        var rng = SeededGenerator(seed: seed)
        return (0..<runs).map { _ in Drag.random(using: &rng) }
    }

    @Test func aDeliberateSwipeMovesAStep() {
        var drag = Drag(
            translation: CGSize(width: 120, height: 10),
            predicted: CGSize(width: 200, height: 10),
            canGoBack: true,
            canSwipeForward: true,
            searchFocused: false,
            railBlocking: false,
            usernameDisabled: false,
            isUsername: false
        )
        #expect(drag.action == .back)
        drag.translation.width = -120
        drag.predicted.width = -200
        #expect(drag.action == .forward)
        drag.isUsername = true
        #expect(drag.action == .submitUsername)
        drag.usernameDisabled = true
        #expect(drag.action == nil)
    }

    @Test func aMostlyVerticalDragNeverNavigates() {
        for drag in Self.drags(seed: 1) where abs(drag.translation.width) <= abs(drag.translation.height) * WelcomeSwipe.dominance {
            #expect(drag.action == nil)
        }
    }

    @Test func aRailScrollOrAFocusedSearchNeverNavigates() {
        for drag in Self.drags(seed: 2) where drag.railBlocking || drag.searchFocused {
            #expect(drag.action == nil)
        }
    }

    /// A short drag counts only when its flick's predicted end passes the
    /// threshold in the drag's own direction. Fails against 16529b38d's
    /// rule, which took a flick flung back the other way as a swipe the
    /// first way.
    @Test func aShortDragNavigatesOnlyOnAFlickItsOwnWay() {
        for drag in Self.drags(seed: 3) where abs(drag.translation.width) < WelcomeSwipe.distance && drag.action != nil {
            #expect(drag.predicted.width * drag.translation.width > 0)
            #expect(abs(drag.predicted.width) >= WelcomeSwipe.predictedDistance)
        }
        let flungBack = Drag(
            translation: CGSize(width: 30, height: 0),
            predicted: CGSize(width: -150, height: 0),
            canGoBack: true,
            canSwipeForward: true,
            searchFocused: false,
            railBlocking: false,
            usernameDisabled: false,
            isUsername: false
        )
        #expect(flungBack.action == nil)
    }

    @Test func theDirectionPicksBackOrForward() {
        for drag in Self.drags(seed: 4) {
            switch drag.action {
            case .back:
                #expect(drag.translation.width > 0)
                #expect(drag.canGoBack)
            case .forward:
                #expect(drag.translation.width < 0)
                #expect(drag.canSwipeForward)
                #expect(!drag.isUsername)
            case .submitUsername:
                #expect(drag.translation.width < 0)
                #expect(drag.canSwipeForward)
                #expect(drag.isUsername)
            case nil:
                break
            }
        }
    }

    @Test func aDisabledUsernameNeverSubmits() {
        for drag in Self.drags(seed: 5) where drag.isUsername && drag.usernameDisabled {
            #expect(drag.action != .submitUsername)
            #expect(drag.action != .forward)
        }
    }

    /// Every drag that clears the gates navigates when the step allows it:
    /// the swipe never goes quiet again (26957c877 removed it).
    @Test func aClearSwipeAlwaysNavigatesWhereTheStepAllows() {
        for drag in Self.drags(seed: 6) {
            let horizontal = abs(drag.translation.width) > abs(drag.translation.height) * WelcomeSwipe.dominance
            guard !drag.railBlocking, !drag.searchFocused, horizontal,
                  abs(drag.translation.width) >= WelcomeSwipe.distance else { continue }
            if drag.translation.width > 0 {
                #expect((drag.action == .back) == drag.canGoBack)
            } else if drag.canSwipeForward, !(drag.isUsername && drag.usernameDisabled) {
                #expect(drag.action != nil)
            }
        }
    }
}
