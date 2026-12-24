@testable import tvseries
import Core
import Foundation
import SwiftUI
import Testing
import UIKit

@MainActor
struct PromptGhostTests {
    @Test func promptGhostHeightsMatchWideAndCompactLayouts() throws {
        #expect(PromptGhost.height(wide: true) == 60)
        #expect(PromptGhost.height(wide: false) == 104)

        let compactVC = UIHostingController(
            rootView: PromptGhost(topPadding: 0, pulse: false)
                .environment(\.kitWide, false)
        )
        compactVC.view.frame = CGRect(x: 0, y: 0, width: 390, height: 200)
        compactVC.view.layoutIfNeeded()
        let compactSize = compactVC.sizeThatFits(in: CGSize(width: 390, height: 400))
        #expect(compactSize.height == 104)

        let wideVC = UIHostingController(
            rootView: PromptGhost(topPadding: 0, pulse: false)
                .environment(\.kitWide, true)
        )
        wideVC.view.frame = CGRect(x: 0, y: 0, width: 730, height: 200)
        wideVC.view.layoutIfNeeded()
        let wideSize = wideVC.sizeThatFits(in: CGSize(width: 730, height: 400))
        #expect(wideSize.height == 60)
    }
}
