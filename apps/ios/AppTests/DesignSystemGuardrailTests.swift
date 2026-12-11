import CoreFoundation
import Testing
@testable import tvseries

/// Structural guardrails preventing recurring visual/icon/sizing regressions
/// across tabs, modals, and floating chrome.
@MainActor
struct DesignSystemGuardrailTests {
    @Test func everyTabUsesA22ptOutlineGlyph() {
        for tab in AppTab.allCases {
            let asset = tab.glyph.assetName(bold: false)
            #expect(asset.hasSuffix(".22"), "Tab \(tab) must use a 22 pt Glyph asset, got \(asset)")
        }
        #expect(AppTab.search.glyph == .search22)
        #expect(AppTab.discover.glyph == .layoutGrid22)
        #expect(AppTab.library.glyph == .library22)
    }

    @Test func sheetCloseAndMoreCircleSizesMatchSpec() {
        #expect(SheetClose.diameter == 44)
        #expect(SheetClose.iconPointSize == 16)
        #expect(MoreCircleButton.defaultDiameter == 40)
        // Poster tiles only; rows and cards take the default (LB17).
        #expect(MoreCircleButton.compactDiameter == 32)
    }
}
