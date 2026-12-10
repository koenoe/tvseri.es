import Observation
import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// A measurement that keeps only its threshold's answer, as
    /// `PersonShowRows` keeps whether its width fits two columns beside the
    /// fold, is asked again when the value it compares with changes, not
    /// only when the width does: a fold that moves the pane at one width
    /// still flips it.
    @MainActor
    struct GeometryThresholdTests {
        @Observable final class Pane {
            var leading: CGFloat? = 200
            var answers: [Bool] = []
        }

        private struct Probe: View {
            let pane: Pane

            var body: some View {
                Color.clear
                    .frame(width: 600, height: 10)
                    .onGeometryChange(for: Bool.self) { [leading = pane.leading] geometry in
                        guard let leading else { return true }
                        return geometry.size.width - leading >= 300
                    } action: { pane.answers.append($0) }
            }
        }

        @Test func theAnswerFollowsTheCapturedValueAtOneWidth() async throws {
            let pane = Pane()
            let window = try SnapshotWindow.show(Probe(pane: pane), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(200))
            #expect(pane.answers.last == true)

            pane.leading = 400
            try await Task.sleep(for: .milliseconds(200))
            #expect(pane.answers.last == false)

            pane.leading = nil
            try await Task.sleep(for: .milliseconds(200))
            #expect(pane.answers.last == true)
        }
    }
}
