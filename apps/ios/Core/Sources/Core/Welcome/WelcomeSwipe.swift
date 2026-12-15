import CoreGraphics

/// The welcome's step swipe across the stage (`WelcomeCover`): right goes
/// Back, left goes forward across steps already visited or done, and on the
/// username step a left swipe submits the name. A drag the rail is
/// scrolling, a focused search, a mostly vertical drag or a short one never
/// moves a step.
public enum WelcomeSwipe {
    public enum Action: Equatable, Sendable {
        case back
        case forward
        /// The username step: the swipe is its Continue.
        case submitUsername
    }

    /// How far a drag must travel to count.
    public static let distance: CGFloat = 56
    /// How far a flick's predicted end must reach, in the drag's direction.
    public static let predictedDistance: CGFloat = 96
    /// Horizontal travel over vertical: below this ratio the drag is a scroll.
    public static let dominance: CGFloat = 1.5

    /// What a finished drag does, if anything. `translation` and
    /// `predicted` are the drag's `translation` and `predictedEndTranslation`.
    public static func decide(
        translation: CGSize,
        predicted: CGSize,
        canGoBack: Bool,
        canSwipeForward: Bool,
        searchFocused: Bool,
        railBlocking: Bool,
        usernameDisabled: Bool,
        isUsername: Bool
    ) -> Action? {
        guard !searchFocused, !railBlocking else { return nil }
        let dx = translation.width
        guard abs(dx) > abs(translation.height) * dominance else { return nil }
        // A flick counts only toward where the finger went: one flung back
        // the other way is a change of mind.
        let flicked = predicted.width * dx > 0 && abs(predicted.width) >= predictedDistance
        guard abs(dx) >= distance || flicked else { return nil }
        if dx > 0 {
            return canGoBack ? .back : nil
        }
        guard canSwipeForward else { return nil }
        guard isUsername else { return .forward }
        return usernameDisabled ? nil : .submitUsername
    }
}
