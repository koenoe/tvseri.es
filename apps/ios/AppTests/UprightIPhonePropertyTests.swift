import Core
import SwiftUI
import Testing
@testable import tvseries

/// An upright iPhone other than the Duo (owner's 16 Pro Max, 11 Dec,
/// dfdc8e0af): the tab bar floats at the window's foot, so nothing may keep
/// clear of a side bar that isn't there, and everything at the foot keeps
/// clear of the bar that is. The Duo is held to what it drew before in
/// every pose.
@MainActor
struct UprightIPhonePropertyTests {
    /// Upright iPhones: 13 mini to 16 Pro Max, with their status bars.
    static let uprightPhones: [(size: CGSize, safeTop: CGFloat)] = [
        (CGSize(width: 375, height: 812), 50),
        (CGSize(width: 390, height: 844), 47),
        (CGSize(width: 393, height: 852), 59),
        (CGSize(width: 402, height: 874), 62),
        (CGSize(width: 430, height: 932), 59),
        (CGSize(width: 440, height: 956), 62),
    ]

    /// The tab bar is at the foot exactly where it floats there: held tall
    /// and on every upright iPhone; never on the Duo closed or open wide,
    /// whose windows have no top inset, nor on any landscape window.
    @Test func theTabBarIsAtTheFootOnEveryUprightIPhoneAndNeverBesideTheDuo() {
        for phone in Self.uprightPhones {
            let pose = Pose(phone.size)
            #expect(pose == .closed, "\(phone.size) is laid out \(pose)")
            #expect(pose.tabBarAtFoot(windowSafeTop: phone.safeTop), "\(phone.size): bar not at the foot")
        }
        #expect(!Pose(SnapshotWindow.closed.size).tabBarAtFoot(windowSafeTop: 0))
        #expect(!Pose(SnapshotWindow.wide.size).tabBarAtFoot(windowSafeTop: 0))
        #expect(Pose(SnapshotWindow.tall.size).tabBarAtFoot(windowSafeTop: 0))
        #expect(Pose(SnapshotWindow.tall.size).tabBarAtFoot(windowSafeTop: 32))
        var random = SeededGenerator(seed: 0x0B1D_11DE)
        for _ in 0..<500 {
            let size = CGSize(width: CGFloat.random(in: 300...1400, using: &random), height: CGFloat.random(in: 300...1400, using: &random))
            let safeTop = random.pick([CGFloat(0), 20, 24, 47, 59, 62])
            let pose = Pose(size)
            if pose == .wide {
                #expect(!pose.tabBarAtFoot(windowSafeTop: safeTop), "\(size) wide: bar at the foot")
            }
            if pose == .closed && safeTop == 0 {
                #expect(!pose.tabBarAtFoot(windowSafeTop: safeTop), "\(size) the Duo closed: bar at the foot")
            }
        }
    }

    /// Every overlay is the system's sheet over a bar at the foot, and the
    /// in-page card only beside the Duo's (the synopsis floated above the
    /// tabs on a 16 Pro Max, 20 Dec).
    @Test func overlaysAreSheetsOverAFootBarAndCardsBesideTheDuos() {
        struct Overlay: @MainActor DuoOverlay {
            let wideForm: DuoWideForm
            let id = 0
            var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit) }
        }
        for form in [DuoWideForm.popover, .modal, .inspector, .sheet, .none] {
            for phone in Self.uprightPhones {
                let pose = Pose(phone.size)
                let presenter = OverlayPresenter<Overlay>()
                presenter.syncLayout(pose: pose, wide: false, barAtFoot: pose.tabBarAtFoot(windowSafeTop: phone.safeTop))
                presenter.open(Overlay(wideForm: form))
                #expect(presenter.sheetTarget != nil && presenter.inPageTarget == nil, "\(phone.size) \(form): not a sheet")
            }
            #expect(Overlay(wideForm: form).surface(pose: .closed, wide: false, barAtFoot: false) == .card, "\(form): the Duo closed lost its card")
        }
    }

    /// The series hero's last block hangs 24 above a tab bar at the foot
    /// and 32 above the screen's foot beside the Duo's bar (dfdc8e0af: on
    /// an upright iPhone the hero hung from the screen's foot, under the
    /// tab bar). For every upright iPhone and the Duo's three poses, over
    /// any scroll container and bottom inset (the tab bar's room at the
    /// foot, the home indicator's beside the bar), the rating row ends 24
    /// above the inset's top edge at the foot, 32 above the window's foot
    /// beside the bar.
    @Test func theHeroHangs24AboveAFootBarAnd32AboveTheDuosScreenFoot() {
        let duo: [(size: CGSize, safeTop: CGFloat)] = [
            (SnapshotWindow.closed.size, 0), (SnapshotWindow.wide.size, 0), (SnapshotWindow.tall.size, 32),
        ]
        var random = SeededGenerator(seed: 0x4E80_F007)
        for window in Self.uprightPhones + duo {
            let atFoot = Pose(window.size).tabBarAtFoot(windowSafeTop: window.safeTop)
            for _ in 0..<200 {
                let container = window.size.height - CGFloat.random(in: 0...120, using: &random)
                let inset = atFoot ? CGFloat.random(in: 49...120, using: &random) : random.pick([CGFloat(0), 20, 34])
                let rowFoot = HeroFoot.firstScreen(container: container, bottomInset: inset, tabBarAtFoot: atFoot)
                    - HeroFoot.gap(tabBarAtFoot: atFoot)
                let label = "\(window.size) container \(container) inset \(inset)"
                if atFoot {
                    #expect(abs(rowFoot - (container - inset - 24)) < 0.01, "\(label): the row ends \(container - inset - rowFoot) above the bar")
                } else {
                    #expect(abs(rowFoot - (container + inset - 32)) < 0.01, "\(label): the row ends \(container + inset - rowFoot) above the screen's foot")
                }
            }
        }
    }

    /// Closed cards and Search run the full width where the tab bar floats
    /// at the foot, whatever side insets the tab reported before (an iPhone
    /// turned upright from landscape, a pose kept from the Duo): over any
    /// sequence of reports, the shell's side insets are 0 after a report
    /// with the bar at the foot. On the Duo every report lands where the
    /// rule before dfdc8e0af put it (`legacyDuo`).
    @Test func sideInsetsAreZeroWithTheBarAtTheFootAndTheDuoKeepsItsRule() {
        var random = SeededGenerator(seed: 0x5EED_0011)
        for run in 0..<200 {
            var insets = ShellTabInsets()
            var legacy = ShellTabInsets()
            for step in 0..<40 {
                let uprightPhone = random.pick([true, false])
                let duoPose = random.pick([Pose.closed, .tall, .wide])
                let side: [CGFloat] = [0, 0, 59, 62, 66, 84]
                let report = EdgeInsets(
                    top: random.pick([0, 0, 24, 32, 59, 62]),
                    leading: random.pick(side),
                    bottom: random.pick([0, 20, 34, 84, 300, 340]),
                    trailing: random.pick(side)
                )
                if uprightPhone {
                    let next = insets.updated(with: report, barAtFoot: true)
                    #expect(next.leading == 0 && next.trailing == 0, "run \(run) step \(step): upright kept \(next.leading)/\(next.trailing)")
                    insets = next
                    // The Duo's own model restarts after an iPhone's.
                    legacy = next
                } else {
                    // The Duo held tall has no side bar to report: the one
                    // input where the rules differ (a side inset held tall)
                    // never comes from the Duo, so the comparison holds it out.
                    let duoReport = duoPose == .tall
                        ? EdgeInsets(top: report.top, leading: 0, bottom: report.bottom, trailing: 0)
                        : report
                    insets = insets.updated(with: duoReport, barAtFoot: duoPose.tabBarAtFoot(windowSafeTop: 0))
                    legacy = Self.legacyDuo(legacy, report: duoReport, pose: duoPose)
                    #expect(insets == legacy, "run \(run) step \(step): the Duo \(duoPose) drew \(insets), before \(legacy)")
                }
            }
        }
    }

    /// The tab's insets before dfdc8e0af, written out from that commit's
    /// parent: the independent record of what the Duo drew.
    private static func legacyDuo(_ was: ShellTabInsets, report: EdgeInsets, pose: Pose) -> ShellTabInsets {
        if (pose == .closed || pose == .wide) && report.leading == 0 && report.trailing == 0 && (was.leading > 0 || was.trailing > 0) {
            return was
        }
        var next = was
        next.leading = report.leading
        next.trailing = report.trailing
        if report.top > 0 { next.top = report.top }
        if was.bottom == 0 || report.bottom < 120 { next.bottom = report.bottom }
        return next
    }

    /// Search's card keeps clear of a tab bar at the foot (its Search
    /// circle closes the card) and sits 8 above the screen's foot where the
    /// bar is at the side; the keyboard, when up, wins in both.
    @Test func searchClearsTheFootBarOnlyWhereItIsAtTheFoot() {
        var random = SeededGenerator(seed: 0x5EA2_C411)
        for _ in 0..<600 {
            let phone = random.pick(Self.uprightPhones)
            let duo = random.pick([SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide])
            let onPhone = random.pick([true, false])
            let size = onPhone ? phone.size : duo.size
            let pose = Pose(size)
            let safeTop: CGFloat = onPhone ? phone.safeTop : 0
            // From the spec, not the rule under test: the bar floats at the
            // foot on every upright iPhone and held tall.
            let atFoot = onPhone || pose == .tall
            let safeBottom = random.pick([CGFloat(0), 34, 83, 84])
            let keyboard = random.pick([CGFloat(0), 0, 291, 336])
            let resolved = SearchOverlayLayout.resolve(
                container: CGRect(origin: .zero, size: size),
                safeArea: EdgeInsets(top: safeTop, leading: 0, bottom: safeBottom, trailing: 0),
                keyboardOverlap: keyboard,
                pose: pose,
                kitWide: size.width >= 768,
                leadingPane: pose == .wide ? size.width / 2 - 52 : nil,
                leadingBarInset: 0,
                trailingBarInset: atFoot ? 0 : 66,
                tabBarAtFoot: atFoot
            )
            let label = "\(size) top \(safeTop) bottom \(safeBottom) keyboard \(keyboard)"
            if keyboard > 0 {
                #expect(resolved.bottom == keyboard + Spacing.s8, "\(label): \(resolved.bottom)")
            } else if atFoot {
                #expect(resolved.bottom == max(safeBottom, Spacing.s8), "\(label): \(resolved.bottom) under the bar")
            } else {
                #expect(resolved.bottom == Spacing.s8, "\(label): \(resolved.bottom) off the screen's foot")
            }
            #expect(resolved.top == max(safeTop, Spacing.s8), "\(label): top \(resolved.top)")
        }
    }
}
