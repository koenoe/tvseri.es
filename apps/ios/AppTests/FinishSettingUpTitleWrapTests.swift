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
        private static let setup = AppSetup(
            action: "Pick services",
            bars: [SetupPart.services, .watching, .watched, .username, .history].map { .init(done: false, part: $0) },
            body: "Pick the services you use. Every series page then says whether it’s on one of yours.",
            close: .init(label: "Close Finish setting up", toast: "Setup closed. You can connect a service any time in Settings.", undo: "Undo"),
            count: "0 of 5",
            doneCount: 0,
            empty: .init(
                thisWeek: .init(
                    action: "Add series you follow",
                    body: "Follow a series and its next episodes and premieres land on your calendar.",
                    part: .watching,
                    title: "Nothing coming up yet"
                )
            ),
            handle: "koen",
            heading: "Where do you watch?",
            line: "Your services next · 0 of 5 done",
            next: .services,
            posters: [],
            preview: .init(address: "tvseri.es/u/", available: "Available · yours immediately", code: "S02E05", you: "you"),
            title: "Finish setting up",
            total: 5
        )

        /// Each pose at the size where its words no longer fit one line:
        /// closed from accessibility 3, an upright iPhone (wider) at 5.
        @Test(arguments: [("closed", DynamicTypeSize.accessibility3), ("promax", .accessibility5)])
        func theTitleWrapsAtAccessibilitySizesAndStaysOneLineByDefault(_ poseName: String, _ large: DynamicTypeSize) async throws {
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == poseName })
            let spec = KitFont.title3.spec(wide: false)

            for typeSize in [DynamicTypeSize.large, large] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(
                    FinishSettingUpRow(setup: Self.setup)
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
                try #require(drawn, "\(poseName) \(typeSize): the row never drew its title")
                await SnapshotWindow.settle()

                let title = try #require(SnapshotFrames.frames[name])
                let card = try #require(SnapshotFrames.frames["finish-setting-up"])
                let line = KitFont.title3.laidOutLineBox(wide: false, typeSize: typeSize, displayScale: window.screen.scale)
                #expect(title.maxX <= card.maxX + 0.5, "\(poseName) \(typeSize): the title runs past the card (\(title) in \(card))")

                if typeSize == .large {
                    #expect(abs(title.height - line) < 1, "\(poseName): one line by default (\(title.height) vs \(line))")
                    continue
                }

                // Wrapped, and every line the words need at its width is drawn.
                #expect(title.height > line * 1.5, "\(poseName) \(typeSize): the title didn't wrap (\(title.height) vs a \(line) line)")
                let font = KitFont.uiFont(
                    face: spec.face,
                    size: spec.size,
                    weight: spec.weight,
                    textStyle: spec.textStyle,
                    typeSize: typeSize,
                    legibility: nil
                )
                let needed = (Self.setup.title as NSString).boundingRect(
                    with: CGSize(width: title.width + 0.5, height: .greatestFiniteMagnitude),
                    options: .usesLineFragmentOrigin,
                    attributes: [.font: font],
                    context: nil
                )
                let lines = (needed.height / font.lineHeight).rounded()
                #expect(lines >= 2, "\(poseName) \(typeSize): the words fit one line at \(title.width)")
                #expect(
                    title.height + 1 >= lines * line,
                    "\(poseName) \(typeSize): \(Int(lines)) lines needed, \(title.height) drawn (a \(line) line): truncated"
                )
            }
        }
    }
}
