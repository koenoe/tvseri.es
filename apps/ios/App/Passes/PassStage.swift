import Core
import SwiftUI

/// Settings, stacked, as the stage its passes move on: the ground of the
/// opened one under everything, the finger that takes one, and the
/// navigation's pass kept in step with the one on screen.
struct PassStage<Ground: View>: ViewModifier {
    let flight: PassFlightDriver
    /// Open wide, where the opened pass's blocks stand beside it
    let split: Bool
    @Binding var room: PassRoom
    /// The closed card's way to the window's edges; none in a sheet
    let bleed: EdgeInsets?
    @Binding var navigation: SettingsNavigation
    /// What the form before this one had open, kept
    let keep: PassKeep
    @ViewBuilder let ground: () -> Ground

    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .background { ground() }
            .coordinateSpace(.named(PassFlightDriver.space))
            .environment(\.passFlight, flight)
            .environment(\.passRoom, room)
            .onGeometryChange(for: StageMeasure.self) { StageMeasure(size: $0.size, safe: $0.safeAreaInsets) } action: { measure($0) }
            .gesture(PassPull(flight: flight))
            .onChange(of: reduceMotion, initial: true) { _, reduce in flight.reduceMotion = reduce }
            .onAppear {
                flight.keep = keep
                // Settings' place alone: with the stage it held the driver,
                // and every Settings closed stayed in memory (18 Dec)
                flight.onTurn = { [place = $navigation] id in
                    if let id, place.wrappedValue.pass != id {
                        place.wrappedValue.openPass(id)
                    } else if id == nil, place.wrappedValue.pass != nil {
                        place.wrappedValue.back()
                    }
                }
                // Opened on a pass, or folded with one open: there at once
                flight.show(navigation.pass, cut: true)
            }
            .onChange(of: navigation.pass) { _, pass in
                flight.show(pass, cut: navigation.pushed != .connectedApps)
            }
            .onDisappear { flight.leaves() }
    }

    private func measure(_ now: StageMeasure) {
        // A sheet's: to its own edges, under the home indicator and beside
        // the Duo's camera
        let bleed = bleed ?? EdgeInsets(top: 0, leading: now.safe.leading, bottom: now.safe.bottom, trailing: now.safe.trailing)
        let next = PassRoom(
            bleed: bleed,
            // Closed, 32 from the window beside the Duo's bar, 20 on an
            // iPhone; a sheet's column is 560 at most, centred
            side: split ? Spacing.s24 : self.bleed.map { $0.trailing > Spacing.s8 ? Spacing.s24 : Spacing.s12 } ?? max(Spacing.s20, (now.size.width - 560) / 2),
            height: now.size.height + bleed.top + bleed.bottom,
            // Closed, the window's own line; where a status bar runs across
            // the top, under it; a sheet's, 18 from its edge
            barTop: self.bleed == nil ? 18 : max(10, windowSafeTop),
            isBeside: split,
            keepsBar: (self.bleed?.trailing ?? 0) > Spacing.s8
        )
        if next != room { room = next }
        flight.room = next
    }
}

/// Outside the stage: nested, it carried the stage's `Ground` into a closure
/// that runs off the main actor
private nonisolated struct StageMeasure: Equatable, Sendable {
    let size: CGSize
    let safe: EdgeInsets
}
