import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

@MainActor
struct ClosedBottomCardTests {
    @Test func cappedHeightLayoutHugsShortContentWithoutExpanding() {
        let layout = CappedHeightLayout(maxHeight: 600) {
            VStack(spacing: 0) {
                Color.clear.frame(height: 52)
                Text("A four-line synopsis that should hug its own height cleanly instead of stretching to 600 pt.")
                    .kitFont(.body)
                    .padding(20)
            }
            .frame(maxWidth: .infinity)
        }

        let host = UIHostingController(rootView: layout)
        let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

        #expect(size.height > 100 && size.height < 260, "Expected hugged height < 260, got \(size.height)")
    }

    @Test func cappedHeightLayoutCapsOversizedContentAtMaxHeight() {
        let layout = CappedHeightLayout(maxHeight: 300) {
            Color.clear.frame(height: 900)
        }

        let host = UIHostingController(rootView: layout)
        let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

        #expect(abs(size.height - 300) < 0.5, "Expected capped height 300, got \(size.height)")
    }

    @Test func remoteCardHugsKeysInsteadOfFillingScreen() {
        let model = DemoServices.model(.signedOut)
        let card = CappedHeightLayout(maxHeight: 620) {
            VStack(spacing: 0) {
                Color.clear.frame(height: 48)
                RemoteKeys()
                    .padding(.horizontal, Spacing.s16)
                    .padding(.bottom, Spacing.s16)
                    .environment(\.remoteDensity, .compactSheet)
            }
            .frame(maxWidth: .infinity)
        }
        .environment(model)

        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

        #expect(size.height > 220 && size.height < 340, "Expected hugged Remote height < 340, got \(size.height)")
    }

    @Test func viewThatFitsWithScrollFallbackHugsShortContent() {
        let model = DemoServices.model(.signedOut)
        let keys = RemoteKeys()
            .padding(.horizontal, Spacing.s16)
            .padding(.top, Spacing.s4)
            .padding(.bottom, Spacing.s16)
            .environment(\.remoteDensity, .compactSheet)
        let card = CappedHeightLayout(maxHeight: 620) {
            VStack(spacing: 0) {
                Color.clear.frame(height: 65)
                CappedHeightLayout(maxHeight: 548) {
                    ViewThatFits(in: .vertical) {
                        keys
                        ScrollView { keys }
                    }
                }
            }
        }
        .environment(model)

        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

        #expect(size.height > 240 && size.height < 360, "Expected ViewThatFits Remote card < 360, got \(size.height)")
    }
}
