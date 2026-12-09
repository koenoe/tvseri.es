import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// Search's card and the keyboard (DESIGN.md, Search: 8 pt above it). 9 Dec:
/// with Recent up the card floated about 140 pt above the keyboard. The
/// overlay pads the card by the keyboard's overlap itself
/// (`SearchOverlayLayout`), and its window's hosting controller also added
/// the keyboard to SwiftUI's safe area, which moved the whole root up
/// although it ignores the safe area (logged in the closed simulator: root
/// 134 pt up, bottom inset 134, with the padding already 312).
@MainActor
struct SearchWindowHostTests {
    @Test func searchWindowLeavesTheKeyboardToTheOverlaysOwnPadding() {
        let controller = SearchWindowHost<EmptyView>.makeHostingController(EmptyView())
        #expect(controller.safeAreaRegions == .container)
    }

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
            keyboardEndFrame: keyboard,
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
