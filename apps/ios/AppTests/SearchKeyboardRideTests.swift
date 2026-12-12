import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Search's card rides the keyboard up on the keyboard's own curve: on
    /// every display frame of the rise the field sits the same gap above the
    /// keyboard as at rest, is never under it and never overshoots. 10 Dec,
    /// in a UI test's recording: the keyboard rose ahead of the card, the
    /// field and × under it for a frame or two, then the card caught up and
    /// overshot a few points (DESIGN.md, Search; the owner's 120 Hz bar).
    /// Closing mirrors it: the card goes back down with the keyboard as it
    /// fades (11 Dec, the owner: it only faded in place, while it opened
    /// with a slide). Closed only: the simulator's screen is the closed
    /// pose's, so a held tall or open wide test window gets a keyboard drawn
    /// at the screen's foot while UIKit reports it at the window's.
    @MainActor
    struct SearchKeyboardRideTests {
        enum Scenario: String, CaseIterable, Sendable {
            /// The field alone, and with a Recent row (a taller card).
            case empty, recent
        }

        private static var keyboardWarmed = false

        @Test(arguments: Scenario.allCases)
        func theFieldRidesTheKeyboardUp(_ scenario: Scenario) async throws {
            let pose = SnapshotWindow.closed
            try await measure(pose: pose, scenario: scenario, label: "\(pose.name)-\(scenario.rawValue)")
        }

        /// Closed with the field focused, as the Close circle does (the
        /// keyboard first, then Search in the shell's animation): on the
        /// frames the field is still drawn it travels down with the falling
        /// keyboard, never holding still while it fades.
        @Test
        func theCardGoesBackDownWithTheKeyboard() async throws {
            let pose = SnapshotWindow.closed
            let label = "\(pose.name)-close"
            let (search, window, done) = try await show(pose: pose, scenario: .recent)
            defer { done() }
            try SimulatorKeyboard.allowFullHeight()
            search.open(focus: true)
            try await Task.sleep(for: .seconds(1.5))

            let probe = RideProbe(window: window)
            probe.prepare()
            probe.start()
            // A few frames at rest first: where the keyboard and field start.
            try await Task.sleep(for: .milliseconds(100))
            window.endEditing(true)
            withAnimation(.snappy(duration: 0.24)) {
                search.close()
            }
            try await Task.sleep(for: .seconds(1))
            probe.stop()
            Self.write(probe.csv, name: "\(label).csv")

            let drawn = probe.frames.filter { $0.field != nil }
            let rest = try #require(drawn.first?.field, "\(label): never saw the field:\n\(probe.seen)")
            let keyboardRise = pose.size.height - (probe.frames.first?.keyboardTop ?? pose.size.height)
            #expect(keyboardRise > 120, "\(label): the keyboard wasn't up when Search closed")
            let lowest = drawn.map { $0.field!.minY }.max() ?? rest.minY
            // At least half the keyboard's height before the field is gone.
            #expect(
                lowest - rest.minY >= keyboardRise / 2,
                "\(label): the field went down \(lowest - rest.minY) pt of the keyboard's \(keyboardRise) over \(drawn.count) frames"
            )
            #expect(try #require(probe.frames.last).field == nil, "\(label): Search was still drawn a second after closing")
        }

        /// The shell over a demo Home in a window of `pose`'s size, Search
        /// closed and the run's first keyboard already loaded.
        private func show(
            pose: SnapshotWindow.Pose,
            scenario: Scenario
        ) async throws -> (SearchState, UIWindow, () -> Void) {
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            // The closed pose's keyboard: the scene upright and still.
            try #require(try await SceneOrientation.settle(scene, in: .portrait), "the scene isn't upright")
            let model = DemoServices.model(.signedOut)
            await model.refresh()
            let search = SearchState(defaults: try #require(UserDefaults(suiteName: "ride-\(UUID().uuidString)")))
            if scenario == .recent {
                search.session.recordRecent(id: 136_315, title: "The Bear", poster: "", year: "2022")
            }
            let root = ShellView(initialTab: .home, search: search)
                .environment(model)
                .windowLayout()
                .tint(.white)
            let window = SnapshotWindow.window(in: scene)
            window.frame = CGRect(origin: .zero, size: pose.size)
            window.rootViewController = UIHostingController(rootView: root)
            window.makeKeyAndVisible()
            let done = {
                search.close()
                window.endEditing(true)
                window.isHidden = true
            }
            try await Task.sleep(for: .seconds(1.5))

            // The run's first keyboard stalls the main thread as it loads.
            if !Self.keyboardWarmed {
                try SimulatorKeyboard.allowFullHeight()
                search.open(focus: true)
                try await Task.sleep(for: .seconds(2))
                search.close()
                window.endEditing(true)
                try await Task.sleep(for: .seconds(1))
                Self.keyboardWarmed = true
            }
            return (search, window, done)
        }

        private func measure(pose: SnapshotWindow.Pose, scenario: Scenario, label: String) async throws {
            let (search, window, done) = try await show(pose: pose, scenario: scenario)
            defer { done() }

            let probe = RideProbe(window: window)
            probe.prepare()
            try SimulatorKeyboard.allowFullHeight()
            probe.start()
            withAnimation(.snappy(duration: 0.24)) {
                search.open(focus: true)
            }
            try await Task.sleep(for: .seconds(1.2))
            probe.stop()
            Self.write(probe.csv, name: "\(label).csv")

            let drawn = probe.frames.filter { $0.field != nil && $0.keyboardTop != nil }
            let last = try #require(drawn.last, "\(label): never saw both the field and the keyboard:\n\(probe.seen)")
            let restField = try #require(last.field)
            let restKeyboard = try #require(last.keyboardTop)
            #expect(restKeyboard < pose.size.height - 120, "\(label): the keyboard never rose")
            let restGap = restKeyboard - restField.maxY
            // At rest the card's foot is 8 pt above the keyboard, the field
            // centred in its 64 pt bar: a harness whose keyboard isn't where
            // the card thinks it is fails here, not by luck below.
            let expectedGap = Spacing.s8 + (64 - restField.height) / 2
            #expect(abs(restGap - expectedGap) <= 1, "\(label): at rest the field sits \(restGap) pt above the keyboard, not \(expectedGap)")

            // The rise was probed, not missed to a stalled main thread.
            let rising = drawn.filter { pose.size.height - ($0.keyboardTop ?? pose.size.height) > 60 }
            #expect(rising.count >= 8, "\(label): only \(rising.count) frames of the rise")
            // Every frame the field is drawn on: the card's foot is 8 pt above
            // the keyboard down or up, so the gap holds from the first.
            let covered = drawn.filter { $0.field!.maxY > $0.keyboardTop! + 0.5 }
            #expect(covered.isEmpty, "\(label): the keyboard covered the field on \(covered.count) frames, first at \(covered.first.map(\.time) ?? 0) s")
            let highest = drawn.map { $0.field!.maxY }.min() ?? restField.maxY
            #expect(highest >= restField.maxY - 0.5, "\(label): the field overshot its rest by \(restField.maxY - highest) pt")
            let drift = drawn.map { abs(($0.keyboardTop! - $0.field!.maxY) - restGap) }.max() ?? 0
            #expect(drift <= 3, "\(label): the field's gap to the keyboard strayed \(drift) pt from its \(restGap) pt rest")
        }

        private static func write(_ text: String, name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            let url = URL(filePath: folder).appending(path: "search-ride")
            try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
            try? Data(text.utf8).write(to: url.appending(path: name))
        }
    }
}

/// Where Search's field and the keyboard are drawn on each display frame:
/// both from presentation layers, in the test window's coordinates.
@MainActor
private final class RideProbe: NSObject {
    struct Frame {
        let time: CFTimeInterval
        let field: CGRect?
        let keyboardTop: CGFloat?
    }

    private let window: UIWindow
    private var link: CADisplayLink?
    private var startTime: CFTimeInterval = 0
    private(set) var frames: [Frame] = []
    /// What the probe saw, for a failure's message.
    var seen: String { "marker \(marker.frame), window \(window.bounds)" }

    init(window: UIWindow) {
        self.window = window
    }

    /// Pins the marker before the keyboard moves.
    func prepare() {
        _ = marker
    }

    func start() {
        frames = []
        startTime = CACurrentMediaTime()
        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        self.link = link
    }

    func stop() {
        link?.invalidate()
        link = nil
    }

    var csv: String {
        (["ms,keyboardTop,fieldMinY,fieldMaxY,gap"] + frames.map { frame in
            let top = frame.keyboardTop.map { "\(($0 * 100).rounded() / 100)" } ?? ""
            let minY = frame.field.map { "\(($0.minY * 100).rounded() / 100)" } ?? ""
            let maxY = frame.field.map { "\(($0.maxY * 100).rounded() / 100)" } ?? ""
            let gap = frame.keyboardTop.flatMap { top in frame.field.map { "\(((top - $0.maxY) * 100).rounded() / 100)" } } ?? ""
            return "\(Int(((frame.time) * 1000).rounded())),\(top),\(minY),\(maxY),\(gap)"
        }).joined(separator: "\n")
    }

    @objc private func tick() {
        frames.append(Frame(time: CACurrentMediaTime() - startTime, field: fieldFrame(), keyboardTop: keyboardTop()))
    }

    /// Search's text field as drawn.
    private func fieldFrame() -> CGRect? {
        func find(_ view: UIView) -> UITextField? {
            if let field = view as? UITextField { return field }
            for child in view.subviews {
                if let found = find(child) { return found }
            }
            return nil
        }
        guard let field = find(window) else { return nil }
        return Self.drawnFrame(of: field.layer, in: window)
    }

    /// The top of the keyboard as drawn: a hidden marker in the test window
    /// pinned to its keyboard layout guide, which UIKit moves inside the
    /// keyboard's own animation.
    private lazy var marker: UIView = {
        let marker = UIView()
        marker.isHidden = false
        marker.alpha = 0
        marker.isUserInteractionEnabled = false
        marker.translatesAutoresizingMaskIntoConstraints = false
        let host: UIView = window.rootViewController?.view ?? window
        host.addSubview(marker)
        host.keyboardLayoutGuide.usesBottomSafeArea = false
        NSLayoutConstraint.activate([
            marker.leadingAnchor.constraint(equalTo: host.leadingAnchor),
            marker.widthAnchor.constraint(equalToConstant: 1),
            marker.heightAnchor.constraint(equalToConstant: 1),
            marker.topAnchor.constraint(equalTo: host.keyboardLayoutGuide.topAnchor),
        ])
        host.layoutIfNeeded()
        return marker
    }()

    private func keyboardTop() -> CGFloat? {
        Self.drawnFrame(of: marker.layer, in: window).minY
    }

    private static func drawnFrame(of layer: CALayer, in window: UIWindow) -> CGRect {
        if let shown = layer.presentation(), let root = window.layer.presentation() {
            return shown.convert(shown.bounds, to: root)
        }
        return layer.convert(layer.bounds, to: window.layer)
    }
}
