import Core
import SwiftUI

/// The ground of every page there is, over the whole window
struct PassGrounds: View {
    /// Read here: an answer (a run's poll) isn't the page's own update
    let data: SettingsData
    let room: PassRoom

    @Environment(\.passFlight) private var flight

    var body: some View {
        ZStack {
            ForEach(flight?.onStage(.ground) ?? [], id: \.self) { id in
                if let colours = data.connectedApps?.colours(of: id) {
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
    let data: SettingsData
    let room: PassRoom

    @Environment(\.passFlight) private var flight

    var body: some View {
        if let flight, flight.isScrolled, let id = flight.pages.last, let colours = data.connectedApps?.colours(of: id) {
            let foot = room.openTop - Spacing.s2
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
