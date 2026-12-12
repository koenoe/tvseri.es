import SwiftUI
import Testing
@testable import tvseries

/// Search's card and the keyboard (DESIGN.md, Search: 8 pt above it). 9 Dec:
/// with Recent up the card floated about 140 pt above the keyboard, as
/// SwiftUI's own keyboard avoidance moved the card on top of the overlay's
/// own padding by the keyboard's overlap (`SearchOverlayLayout`).
struct SearchOverlayLayoutTests {
    /// Keyboard end frames as the app received them: closed from the Duo
    /// simulator's log; held tall measured on the owner's Duo (366 pt).
    @Test(arguments: [
        (Pose.closed, CGSize(width: 466, height: 678), CGRect(x: 0, y: 374, width: 466, height: 304)),
        (Pose.tall, CGSize(width: 669, height: 951), CGRect(x: 0, y: 585, width: 669, height: 366)),
    ])
    func cardFootSitsEightPointsAboveARealKeyboard(pose: Pose, size: CGSize, keyboard: CGRect) {
        let container = CGRect(origin: .zero, size: size)
        let layout = SearchOverlayLayout.resolve(
            container: container,
            safeArea: EdgeInsets(top: 24, leading: 0, bottom: 20, trailing: 0),
            keyboardOverlap: KeyboardFrame.overlap(keyboard, in: container),
            pose: pose,
            kitWide: false,
            leadingPane: nil,
            leadingBarInset: 0,
            trailingBarInset: pose == .closed ? 84 : 0
        )
        #expect(container.maxY - layout.bottom == keyboard.minY - Spacing.s8)
        #expect(layout.keyboardVisible)
    }
}
