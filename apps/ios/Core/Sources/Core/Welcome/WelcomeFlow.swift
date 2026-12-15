import Foundation

/// Where the welcome stands and what its controls say: the opening, then the
/// server's steps in its order. Pure, so the rules are tested without views.
public struct WelcomeFlow: Equatable, Sendable {
    /// The steps this build draws, in the server's order.
    public let steps: [SetupPart]
    /// Nil on the opening (the Spotlight with Start).
    public private(set) var index: Int?
    /// Highest step index reached in this run (or opened to from Finish
    /// setting up), so swiping forward returns across visited steps without
    /// skipping past unseen ones.
    public private(set) var furthestIndex: Int?

    /// From the start (the opening), or at `part` when Finish setting up or
    /// an empty state opens it; a part this build has no step for opens
    /// the first step.
    public init(steps: [SetupPart], at part: SetupPart? = nil, completed: Set<SetupPart> = []) {
        self.steps = steps.filter { $0 != .unknown }
        if let part {
            index = self.steps.firstIndex(of: part) ?? (self.steps.isEmpty ? nil : 0)
        } else {
            index = nil
        }
        let highestCompleted = self.steps.enumerated()
            .filter { completed.contains($0.element) }
            .map(\.offset)
            .max()
        switch (index, highestCompleted) {
        case let (a?, b?): furthestIndex = max(a, b)
        case let (a?, nil): furthestIndex = a
        case let (nil, b?): furthestIndex = b
        case (nil, nil): furthestIndex = nil
        }
    }

    public var isOpening: Bool { index == nil }

    public var part: SetupPart? { index.map { steps[$0] } }

    public var isLast: Bool { index == steps.count - 1 }

    /// "Step 2 of 5", for VoiceOver; nil on the opening. The App API's
    /// welcome carries no step words yet (the web's `actions.step`).
    public var stepLabel: String? {
        index.map { Self.stepLabel(index: $0, total: steps.count) }
    }

    public static func stepLabel(index: Int, total: Int) -> String {
        "Step \(index + 1) of \(total)"
    }

    /// Every step has Back; the first step's goes to the opening.
    public var canGoBack: Bool { index != nil }

    /// Swiping left moves forward only across steps already visited or completed.
    public var canSwipeForward: Bool {
        guard let furthestIndex else { return false }
        let current = index ?? -1
        return current < furthestIndex && current + 1 < steps.count
    }

    /// Moves on; false at the last step (Done closes the welcome).
    @discardableResult
    public mutating func advance() -> Bool {
        guard !steps.isEmpty else { return false }
        guard let index else {
            self.index = 0
            furthestIndex = max(furthestIndex ?? -1, 0)
            return true
        }
        guard index + 1 < steps.count else { return false }
        let next = index + 1
        self.index = next
        furthestIndex = max(furthestIndex ?? -1, next)
        return true
    }

    public mutating func back() {
        guard let index else { return }
        self.index = index > 0 ? index - 1 : nil
    }

    /// The step's one button, what it does (never Next: it read as the next
    /// poster): Skip this step with nothing picked, Continue with n once
    /// picked, Continue on the username, Done on the last.
    public func primaryLabel(picked: Int, actions: Welcome.Actions) -> String {
        // The web's `primaryAction`: the last step ends for now until
        // something is connected (only the web connects).
        if isLast { return picked > 0 ? actions.done : actions.doneForNow }
        switch part {
        case .username, .history, .unknown, nil:
            return actions.continue
        case .services, .watching, .watched:
            return picked > 0 ? Welcome.fill(actions.continueWith, ["n": String(picked)]) : actions.skip
        }
    }
}
