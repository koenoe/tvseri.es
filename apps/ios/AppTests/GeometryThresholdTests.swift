import Core
import Observation
import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// The person's series list keeps only whether its width fits two columns
    /// beside the fold (`PersonShowRows`), and is asked again when the pane
    /// changes, not only when the width does: a fold that moves the pane at
    /// one width still flips it.
    @MainActor
    struct GeometryThresholdTests {
        @Observable final class Pane {
            var leading: CGFloat? = 360
        }

        private struct Host: View {
            let list: PersonPage.SeriesList
            let pane: Pane
            @State private var unfolded = false

            var body: some View {
                NavigationStack {
                    ScrollView {
                        PersonSeriesList(personID: 17_419, list: list, me: nil, filter: .all, unfolded: $unfolded, retry: {})
                            .environment(\.leadingPane, pane.leading)
                    }
                }
            }
        }

        @Test func theColumnsFollowThePaneAtOneWidth() async throws {
            AccessibilityTree.enable()
            let list = try JSONDecoder().decode(PersonPage.self, from: Data(DemoPersonData.cranston.utf8)).series
            let names = list.rows(for: .all).prefix(2).map(\.name)
            try #require(names.count == 2)
            let pane = Pane()
            let host = Host(list: list, pane: pane).environment(DemoServices.model(.signedOut))
            let window = try SnapshotWindow.show(host, in: SnapshotWindow.wide)
            defer { window.isHidden = true }

            func columns() -> Int {
                let rows = names.compactMap { name in
                    AccessibilityTree.first(in: window) { $0.hasPrefix(name) }.map { AccessibilityTree.frame(of: $0, in: window) }
                }
                return rows.count < 2 ? 0 : abs(rows[0].minX - rows[1].minX) < 1 ? 1 : 2
            }
            #expect(await SnapshotWindow.frames(until: { columns() == 2 }), "\(columns()) columns with a second one a phone wide")
            pane.leading = 600
            #expect(await SnapshotWindow.frames(until: { columns() == 1 }), "\(columns()) columns with about 245 pt left for the second")
            pane.leading = 360
            #expect(await SnapshotWindow.frames(until: { columns() == 2 }), "\(columns()) columns with the pane back")
        }
    }
}
