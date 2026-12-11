import SwiftUI

/// The shown tab's safe area as the shell's overlays use it: the Duo's
/// vertical bar on either side (the closed cards and Search clear it), the
/// status bar's top and the bottom inset Search sits above.
nonisolated struct ShellTabInsets: Equatable {
    var leading: CGFloat = 0
    var trailing: CGFloat = 0
    var top: CGFloat = 0
    var bottom: CGFloat = 0

    /// The insets after the tab reports `insets`.
    /// - Parameter barAtFoot: the tab bar floats along the window's foot
    ///   (`Pose.tabBarAtFoot`), so there's no side bar to clear.
    func updated(with insets: EdgeInsets, barAtFoot: Bool) -> ShellTabInsets {
        var next = self
        // The side insets are the Duo's vertical bar. Where the tab bar
        // floats at the foot there's no bar to clear, so a side inset kept
        // from another pose (an iPhone turned upright) mustn't narrow the
        // closed cards (owner, 11 Dec: Settings on a 16 Pro Max).
        let leading = barAtFoot ? 0 : insets.leading
        let trailing = barAtFoot ? 0 : insets.trailing
        // A tab that briefly reports no side insets beside the Duo's bar
        // keeps the bar's last inset.
        let keepsBar = !barAtFoot && leading == 0 && trailing == 0 && (self.leading > 0 || self.trailing > 0)
        guard !keepsBar else { return self }
        next.leading = leading
        next.trailing = trailing
        if insets.top > 0 {
            next.top = insets.top
        }
        // The keyboard's inset (over 120) never replaces the bar's.
        if bottom == 0 || insets.bottom < 120 {
            next.bottom = insets.bottom
        }
        return next
    }
}
