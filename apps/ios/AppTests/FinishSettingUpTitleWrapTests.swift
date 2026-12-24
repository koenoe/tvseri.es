import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Finish setting up's eyebrow title wraps at a large text size and is
    /// never cut: it once sat in `.fixedSize()`, so at accessibility sizes it
    /// ran past the card on one line. At the default size it stays one line.
    @MainActor
    struct FinishSettingUpTitleWrapTests {
        /// Each pose at the size where its words no longer fit one line:
        /// closed from accessibility 3, an upright iPhone (wider) at 5.
        @Test(arguments: [(SnapshotWindow.closed, DynamicTypeSize.accessibility3), (SnapshotWindow.proMax, .accessibility5)])
        func theTitleWrapsAtAccessibilitySizesAndStaysOneLineByDefault(_ pose: SnapshotWindow.Pose, _ large: DynamicTypeSize) async throws {
            let setup = try AppSetup.atServices()
            let spec = KitFont.title3.spec(wide: false)

            for typeSize in [DynamicTypeSize.large, large] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(
                    FinishSettingUpRow(setup: setup)
                        .padding(Spacing.page)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        .environment(\.dynamicTypeSize, typeSize)
                        .environment(model),
                    in: pose
                )
                defer { window.isHidden = true }
                let name = FinishSettingUpRow.titleFrameName
                let drawn = await SnapshotWindow.frames(until: {
                    (SnapshotFrames.mounted[name] ?? 0) > 0 && SnapshotFrames.frames["finish-setting-up"] != nil
                }, limit: 240)
                try #require(drawn, "\(pose.name) \(typeSize): the row never drew its title")
                await SnapshotWindow.settle()

                let title = try #require(SnapshotFrames.frames[name])
                let card = try #require(SnapshotFrames.frames["finish-setting-up"])
                let line = KitFont.title3.laidOutLineBox(wide: false, typeSize: typeSize, displayScale: window.screen.scale)
                #expect(title.maxX <= card.maxX + 0.5, "\(pose.name) \(typeSize): the title runs past the card (\(title) in \(card))")

                if typeSize == .large {
                    #expect(abs(title.height - line) < 1, "\(pose.name): one line by default (\(title.height) vs \(line))")
                    continue
                }

                // Wrapped, and every line the words need at its width is drawn.
                #expect(title.height > line * 1.5, "\(pose.name) \(typeSize): the title didn't wrap (\(title.height) vs a \(line) line)")
                let font = KitFont.uiFont(
                    face: spec.face,
                    size: spec.size,
                    weight: spec.weight,
                    textStyle: spec.textStyle,
                    typeSize: typeSize,
                    legibility: nil
                )
                let needed = (setup.title as NSString).boundingRect(
                    with: CGSize(width: title.width + 0.5, height: .greatestFiniteMagnitude),
                    options: .usesLineFragmentOrigin,
                    attributes: [.font: font],
                    context: nil
                )
                let lines = (needed.height / font.lineHeight).rounded()
                #expect(lines >= 2, "\(pose.name) \(typeSize): the words fit one line at \(title.width)")
                #expect(
                    title.height + 1 >= lines * line,
                    "\(pose.name) \(typeSize): \(Int(lines)) lines needed, \(title.height) drawn (a \(line) line): truncated"
                )
            }
        }
    }
}
