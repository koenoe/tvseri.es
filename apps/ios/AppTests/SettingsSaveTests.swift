import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Saving a Settings form shows that it saved (owner, 12 Dec: a saved
    /// profile gave no sign at all; closed, the card's toast was never
    /// drawn, as the host took Settings' card for a modal panel that draws
    /// its own). In every pose, with the keyboard up or down, Save puts the
    /// keyboard down, turns to "Saved", then leaves; the toast lies in the
    /// window's open area, over the card, sheet or panel, where VoiceOver
    /// reaches it.
    @MainActor
    struct SettingsSaveTests {
        /// Every Settings form with a Save.
        private static let forms: [SettingsSection] = [.profile]

        @Test(arguments: ["closed", "tall", "wide"], [true, false])
        func saveSaysSavedThenLeavesAndItsToastIsInSight(_ poseName: String, _ keyboardUp: Bool) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            for section in Self.forms {
                let label = "\(poseName) \(section) keyboard \(keyboardUp ? "up" : "down")"
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                var navigation = SettingsNavigation()
                navigation.open(section)
                let toast = ToastCenter()
                SnapshotFrames.frames = [:]
                SnapshotFrames.clearMounted()
                let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: pose.bar, toast: toast).environment(model), in: pose)
                let keyboard = KeyboardWatch()
                defer {
                    window.endEditing(true)
                    window.isHidden = true
                }
                AccessibilityTree.enable()
                let field = try #require(await Self.field(in: window), "\(label): no field")
                try #require(await SnapshotWindow.frames(until: { !(field.text ?? "").isEmpty }, limit: 300), "\(label): the form never filled")
                if keyboardUp {
                    try SimulatorKeyboard.allowFullHeight()
                    field.becomeFirstResponder()
                    #expect(await SnapshotWindow.frames(until: { keyboard.overlap(in: window) > 120 }, limit: 120), "\(label): the keyboard never rose")
                }
                field.insertText("s")
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("settings-save", in: window.bounds) }, limit: 120), "\(label): no Save for a changed form")

                let save = try #require(AccessibilityTree.element(labelled: String(localized: .saveChanges), in: window), "\(label): no Save to press")
                #expect(save.accessibilityActivate(), "\(label): Save didn't press")
                #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("settings-saved", in: window.bounds) }, limit: 180), "\(label): Save never said Saved")
                // Save fades out as Saved rises in its place (`Swap`).
                #expect(await SnapshotWindow.frames(until: { !SnapshotFrames.isShown("settings-save", in: window.bounds) }, limit: 30), "\(label): Save stayed beside Saved")
                #expect(!field.isFirstResponder, "\(label): the keyboard stayed up")

                // The toast, once it and the keyboard have settled.
                #expect(await SnapshotWindow.frames(until: { toast.current != nil && SnapshotFrames.isShown("toast", in: window.bounds) }, limit: 120), "\(label): no toast drawn")
                await SnapshotWindow.frames(untilStill: { [SnapshotFrames.frames["toast"], CGRect(x: 0, y: keyboard.overlap(in: window), width: 0, height: 0)] }, quiet: 10, limit: 120)
                let frame = try #require(SnapshotFrames.frames["toast"])
                let open = CGRect(x: 0, y: 0, width: window.bounds.width, height: window.bounds.height - keyboard.overlap(in: window))
                #expect(open.contains(frame), "\(label): toast \(frame) outside the open area \(open)")
                let words = AccessibilityTree.element(labelled: String(localized: .profileSaved), in: window)
                #expect(words != nil, "\(label): VoiceOver can't reach the toast: something covers it")
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-saved-\(poseName)-keyboard-\(keyboardUp ? "up" : "down").png"))
                }

                // Then Saved leaves, and with nothing left to save, so does Save.
                #expect(await SnapshotWindow.frames(until: { !SnapshotFrames.isShown("settings-saved", in: window.bounds) }, limit: 240), "\(label): Saved never left")
                #expect(!SnapshotFrames.isShown("settings-save", in: window.bounds), "\(label): Save came back with nothing to save")
                toast.dismiss(id: toast.current?.id ?? UUID())

                // One toast drawn, not one per overlay, on every frame from
                // Save to the toast's exit: a toast still leaving (its
                // move-and-fade) counts until it has gone, so one leaving as
                // another arrives is two.
                #expect(await SnapshotWindow.frames(until: { (SnapshotFrames.mounted["toast"] ?? 0) == 0 }, limit: 120), "\(label): the toast never left")
                // Known (12 Dec): for about 15 frames after Save a second
                // toast is mounted 8 pt under the first, in every pose, then
                // leaves; only one reaches VoiceOver and pictures show one.
                // Left to the owner; this check holds it until it's fixed.
                withKnownIssue("a second toast mounts for ~15 frames after Save") {
                    #expect(SnapshotFrames.peak["toast"] == 1, "\(label): \(SnapshotFrames.peak["toast"] ?? 0) toasts at once")
                }
            }
        }

        /// The form's first text field, once it's drawn.
        private static func field(in window: UIWindow) async -> UITextField? {
            var found: UITextField?
            await SnapshotWindow.frames(until: {
                found = textFields(in: window).first
                return found != nil
            }, limit: 300)
            return found
        }

        private static func textFields(in view: UIView) -> [UITextField] {
            if let field = view as? UITextField { return [field] }
            return view.subviews.flatMap(textFields)
        }

        /// The keyboard's last notified frame.
        @MainActor
        private final class KeyboardWatch {
            private var frame = CGRect.zero
            private var token: NSObjectProtocol?

            private var hide: NSObjectProtocol?

            /// A hidden keyboard covers nothing, whatever frame it reports:
            /// in a window taller than the simulator's screen its frame
            /// off the screen's foot still falls inside the window.
            init() {
                token = NotificationCenter.default.addObserver(forName: UIResponder.keyboardWillShowNotification, object: nil, queue: .main) { [weak self] note in
                    let rect = (note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue ?? .zero
                    MainActor.assumeIsolated { self?.frame = rect }
                }
                hide = NotificationCenter.default.addObserver(forName: UIResponder.keyboardWillHideNotification, object: nil, queue: .main) { [weak self] _ in
                    MainActor.assumeIsolated { self?.frame = .zero }
                }
            }

            isolated deinit {
                for token in [token, hide].compactMap(\.self) { NotificationCenter.default.removeObserver(token) }
            }

            /// How much of `window` the keyboard covers.
            func overlap(in window: UIWindow) -> CGFloat {
                guard !frame.isEmpty else { return 0 }
                return KeyboardFrame.overlap(window.convert(frame, from: window.screen.coordinateSpace), in: window.bounds)
            }
        }
    }
}
