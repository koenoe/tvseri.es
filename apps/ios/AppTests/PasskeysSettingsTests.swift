import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings' Passkeys through the shell's own host, in every Duo pose:
    /// the list's row follows Profile, the page lists each passkey with when
    /// it was added and last used and its ⋯, and Add a passkey stays,
    /// unpressable, at the account's limit with the line that says why.
    @MainActor
    struct PasskeysSettingsTests {
        @Test(arguments: SnapshotWindow.all)
        func thePageListsEachPasskeyWithItsDatesAndAdd(_ pose: SnapshotWindow.Pose) async throws {
            let window = try await show(.signedIn, pose: pose)
            defer { window.isHidden = true }

            let mac = await AccessibilityTree.element(in: window) { $0.hasPrefix("Mac, Added Nov 3") }
            #expect(mac != nil, "\(pose.name): no Mac passkey with its dates")
            #expect(mac.map { label($0).contains("Not used yet") } == true, "\(pose.name): the Mac never signed in")
            let iPhone = await AccessibilityTree.element(in: window) { $0.hasPrefix("iPhone, Added Oct 3") }
            #expect(iPhone.map { label($0).contains("Last used Nov 11") } == true, "\(pose.name): the iPhone's last use")
            #expect(AccessibilityTree.element(labelled: String(localized: .moreActions("Mac")), in: window) != nil, "\(pose.name): no ⋯ for the Mac")

            let add = try #require(AccessibilityTree.element(labelled: String(localized: .addPasskey), in: window), "\(pose.name): no Add a passkey")
            #expect(!add.accessibilityTraits.contains(.notEnabled), "\(pose.name): Add is off below the limit")
            let shown = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("passkeys-add", in: window.bounds) }, limit: 300)
            #expect(shown, "\(pose.name): Add is out of sight")
            SnapshotPNG.save(window, as: "settings-passkeys-\(pose.name)")
        }

        @Test(arguments: SnapshotWindow.all)
        func atTheLimitAddStaysButCantBePressed(_ pose: SnapshotWindow.Pose) async throws {
            let window = try await show(.signedIn, pose: pose, answers: ["/api/app/me/passkeys": DemoPasskeysData.full])
            defer { window.isHidden = true }

            let words = try JSONDecoder().decode(Passkeys.self, from: Data(DemoPasskeysData.full.utf8)).words
            let line = await AccessibilityTree.element(in: window) { $0.contains(words.add.limit) }
            #expect(line != nil, "\(pose.name): no line saying why Add is off")
            let add = try #require(AccessibilityTree.element(labelled: String(localized: .addPasskey), in: window), "\(pose.name): Add left")
            #expect(add.accessibilityTraits.contains(.notEnabled), "\(pose.name): Add pressable at the limit")
        }

        /// The list's row: Passkeys after Profile, with the web's static line.
        @Test func theListsRowFollowsProfile() async throws {
            let pose = SnapshotWindow.tall
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let window = try SnapshotWindow.show(SettingsHost(navigation: SettingsNavigation()).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let row = await AccessibilityTree.element(in: window) { $0 == String(localized: .passkeys) }
            #expect(row.flatMap(\.accessibilityValue) == String(localized: .passkeysLine))
            let profile = try #require(AccessibilityTree.element(labelled: String(localized: .profile), in: window))
            let passkeys = try #require(row)
            #expect(AccessibilityTree.frame(of: profile, in: window).maxY <= AccessibilityTree.frame(of: passkeys, in: window).minY, "Passkeys isn't under Profile")
        }

        // MARK: Helpers

        private func show(_ mode: DemoServices.Mode, pose: SnapshotWindow.Pose, answers: [String: String] = [:]) async throws -> UIWindow {
            let model = DemoServices.model(mode, answers: answers)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.passkeys)
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model), in: pose)
            AccessibilityTree.enable()
            return window
        }

        private func label(_ element: NSObject) -> String {
            element.accessibilityLabel ?? ""
        }
    }
}
