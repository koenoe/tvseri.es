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
        @Test(arguments: ["closed", "tall", "wide"])
        func thePageListsEachPasskeyWithItsDatesAndAdd(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await show(.signedIn, pose: pose)
            defer { window.isHidden = true }

            let mac = await element(in: window) { $0.hasPrefix("Mac, Added Nov 3") }
            #expect(mac != nil, "\(poseName): no Mac passkey with its dates")
            #expect(mac.map { label($0).contains("Not used yet") } == true, "\(poseName): the Mac never signed in")
            let iPhone = await element(in: window) { $0.hasPrefix("iPhone, Added Oct 3") }
            #expect(iPhone.map { label($0).contains("Last used Nov 11") } == true, "\(poseName): the iPhone's last use")
            #expect(AccessibilityTree.element(labelled: String(localized: .moreActions("Mac")), in: window) != nil, "\(poseName): no ⋯ for the Mac")

            let add = try #require(AccessibilityTree.element(labelled: String(localized: .addPasskey), in: window), "\(poseName): no Add a passkey")
            #expect(!add.accessibilityTraits.contains(.notEnabled), "\(poseName): Add is off below the limit")
            let shown = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("passkeys-add", in: window.bounds) }, limit: 300)
            #expect(shown, "\(poseName): Add is out of sight")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-passkeys-\(poseName).png"))
            }
        }

        @Test(arguments: ["closed", "tall", "wide"])
        func atTheLimitAddStaysButCantBePressed(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await show(.signedIn, pose: pose, answers: ["/api/app/me/passkeys": DemoPasskeysData.full])
            defer { window.isHidden = true }

            let line = await element(in: window) { $0.contains(String(localized: .passkeyLimitLine)) }
            #expect(line != nil, "\(poseName): no line saying why Add is off")
            let add = try #require(AccessibilityTree.element(labelled: String(localized: .addPasskey), in: window), "\(poseName): Add left")
            #expect(add.accessibilityTraits.contains(.notEnabled), "\(poseName): Add pressable at the limit")
        }

        /// The list's row: Passkeys after Profile, with the web's static line.
        @Test func theListsRowFollowsProfile() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "tall" })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let window = try SnapshotWindow.show(SettingsHost(navigation: SettingsNavigation(), bar: pose.bar).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()

            let row = await element(in: window) { $0 == String(localized: .passkeys) }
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
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: pose.bar).environment(model), in: pose)
            AccessibilityTree.enable()
            return window
        }

        /// The first element whose label matches, once it's drawn.
        private func element(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 300)
            return found
        }

        private func label(_ element: NSObject) -> String {
            element.accessibilityLabel ?? ""
        }
    }
}
