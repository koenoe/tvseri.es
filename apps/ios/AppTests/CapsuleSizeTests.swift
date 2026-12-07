import SwiftUI
import Testing
import UIKit
@testable import tvseries

@MainActor
struct CapsuleSizeTests {
    @Test(arguments: [CapsuleSize.lg, .md, .sm, .xs])
    func primaryAndBorderedCapsulesMatchHeight(_ size: CapsuleSize) {
        let primary = UIHostingController(
            rootView: Button {} label: {
                CapsuleLabel(verbatim: "Open Stick", glyph: .arrowRight16, size: size)
            }
            .buttonStyle(.primaryCapsule(size, leadingIcon: true, fullWidth: false))
        )
        let bordered = UIHostingController(
            rootView: Button {} label: {
                CapsuleLabel(title: .watchlist, glyph: .plus16, size: size)
            }
            .buttonStyle(.borderedCapsule(size, leadingIcon: true))
        )

        let pSize = primary.sizeThatFits(in: CGSize(width: 400, height: 200))
        let bSize = bordered.sizeThatFits(in: CGSize(width: 400, height: 200))

        #expect(abs(pSize.height - size.height) < 0.5, "primary \(size) was \(pSize.height), expected \(size.height)")
        #expect(abs(bSize.height - size.height) < 0.5, "bordered \(size) was \(bSize.height), expected \(size.height)")
        #expect(abs(pSize.height - bSize.height) < 0.5, "primary \(pSize.height) != bordered \(bSize.height)")
    }
}
