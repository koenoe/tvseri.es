import Core
import SwiftUI

/// Settings' page as the stage its passes move on: its room, the finger that
/// takes one, and the navigation's pass kept in step with the one on screen.
struct PassStage: ViewModifier {
    let flight: PassFlightDriver
    /// Open wide, where the opened pass's blocks stand beside it
    let split: Bool
    @Binding var room: PassRoom
    let place: SettingsPlace

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .coordinateSpace(.named(PassFlightDriver.space))
            .environment(\.passFlight, flight)
            .environment(\.passRoom, room)
            .onGeometryChange(for: StageMeasure.self) { StageMeasure(size: $0.size, safe: $0.safeAreaInsets) } action: { measure($0) }
            .onChange(of: split) { measure(nil) }
            .gesture(PassPull(flight: flight))
            .onChange(of: reduceMotion, initial: true) { _, reduce in flight.reduceMotion = reduce }
            // Again after another tab or page covered it
            .onAppear {
                // The place alone: with the stage it held the driver, and
                // every Settings closed stayed in memory (18 Dec)
                flight.onTurn = { [place] id in
                    if let id, place.navigation.pass != id {
                        place.navigation.openPass(id)
                    } else if id == nil, place.navigation.pass != nil {
                        place.navigation.back()
                    }
                }
                // Opened on a pass: there at once
                flight.show(place.navigation.pass, cut: true)
            }
            .onChange(of: place.navigation.pass) { _, pass in
                flight.show(pass, cut: place.navigation.pushed != .connectedApps)
            }
            .onDisappear { flight.leaves() }
    }

    private func measure(_ now: StageMeasure?) {
        var next = room
        if let now {
            next.bleed = now.safe
            next.height = now.size.height + now.safe.top + now.safe.bottom
            // Closed, the board's 24 beside the Duo's bar; held tall a
            // column of 560 at most, centred
            next.side = max(Spacing.s24, (now.size.width - 560) / 2)
        }
        next.isBeside = split
        if split { next.side = Spacing.s24 }
        if next != room { room = next }
        flight.room = next
    }
}

private nonisolated struct StageMeasure: Equatable, Sendable {
    let size: CGSize
    let safe: EdgeInsets
}
