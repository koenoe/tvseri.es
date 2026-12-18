import Core
import SwiftUI

/// An opened pass's ground beside Settings' card, closed and open wide: the
/// Duo's side bar stays over it, so the tab on show draws that part, under
/// the bar, and the card the rest. One per shell; Settings fills it in while
/// it's a card.
@Observable @MainActor
final class PassBackdrop {
    fileprivate(set) var flight: PassFlightDriver?
    fileprivate(set) var apps: ConnectedApps?
    fileprivate(set) var room = PassRoom()

    /// How far it's in: what dims the tab gives way to it
    var openness: Double { flight?.openness ?? 0 }
}

/// The tab's part, over its page and under the bar
struct PassGroundUnderBar: ViewModifier {
    let backdrop: PassBackdrop
    let overlays: OverlayPresenter<ShellSheet>
    /// Only the tab on show draws it
    let onShow: Bool

    func body(content: Content) -> some View {
        content.overlay {
            if onShow { PassTabGround(backdrop: backdrop, overlays: overlays) }
        }
    }
}

/// Read here, so a pass opening isn't the tab's own update
private struct PassTabGround: View {
    let backdrop: PassBackdrop
    let overlays: OverlayPresenter<ShellSheet>

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let cardIsUp = overlays.inPageTarget == .settings
        PassGrounds(apps: backdrop.apps, room: backdrop.room)
            .environment(\.passFlight, backdrop.flight)
            .recordsSnapshotFrame("pass-ground-tab")
            // Settings closed with a pass open: it leaves with the card
            .opacity(cardIsUp ? 1 : 0)
            .animation(reduceMotion ? nil : .snappy(duration: 0.28), value: cardIsUp)
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

/// The card's shadow, gone by the time a pass's ground runs past its edge
struct PassCardShadow: ViewModifier {
    var opacity = 0.36
    var radius: CGFloat = 24
    var y: CGFloat = 10

    @Environment(PassBackdrop.self) private var backdrop: PassBackdrop?

    func body(content: Content) -> some View {
        content.shadow(color: .black.opacity(opacity * (1 - (backdrop?.openness ?? 0))), radius: radius, y: y)
    }
}

/// The ground of every page there is, over the whole window
struct PassGrounds: View {
    let apps: ConnectedApps?
    let room: PassRoom

    @Environment(\.passFlight) private var flight

    var body: some View {
        ZStack {
            ForEach(flight?.onStage(.ground) ?? [], id: \.self) { id in
                if let colours = apps?.colours(of: id) {
                    PassOpenGround(look: PassLook(colours), room: room)
                        .modifier(PassGroundFades(id: id))
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// A scrolled page's top fading out under the bar: the ground once more over
/// it, never a mask, which would draw the whole page again every frame
struct PassUnderBar: View {
    let apps: ConnectedApps?
    let room: PassRoom

    @Environment(\.passFlight) private var flight

    var body: some View {
        if let flight, flight.isScrolled, let id = flight.pages.last, let colours = apps?.colours(of: id) {
            let foot = room.barTop + 44 + 18
            PassOpenGround(look: PassLook(colours), room: room)
                .mask(alignment: .top) {
                    LinearGradient(
                        stops: [.init(color: .black, location: 1 - 18 / foot), .init(color: .clear, location: 1)],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                    .frame(height: foot)
                }
                .modifier(PassGroundFades(id: id))
        }
    }
}

/// Settings' own part in the shell's backdrop, while its card leaves the bar
/// in sight
struct PassFillsBackdrop: ViewModifier {
    let flight: PassFlightDriver
    let apps: ConnectedApps?
    let room: PassRoom

    @Environment(PassBackdrop.self) private var backdrop: PassBackdrop?

    func body(content: Content) -> some View {
        content
            .onChange(of: room, initial: true) { fill() }
            .onChange(of: apps, initial: true) { fill() }
            .onDisappear { if backdrop?.flight === flight { backdrop?.flight = nil } }
    }

    private func fill() {
        guard let backdrop else { return }
        guard room.keepsBar else {
            if backdrop.flight === flight { backdrop.flight = nil }
            return
        }
        backdrop.flight = flight
        backdrop.apps = apps
        backdrop.room = room
    }
}
