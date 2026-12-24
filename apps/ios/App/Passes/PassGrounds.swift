import Core
import SwiftUI

/// One view for each opened page there is (`PassFlightDriver.onStage`), read
/// here so a page coming or going isn't Settings' own update
struct OnStage<Page: View>: View {
    let part: PassPart
    @ViewBuilder let page: (String) -> Page

    @Environment(\.passFlight) private var flight

    var body: some View {
        ForEach(flight?.onStage(part) ?? [], id: \.self) { page($0) }
    }
}

/// An opened page's ground, over the whole window
struct PassPageGround: View {
    let id: String
    /// Read here: an answer (a run's poll) isn't the page's own update
    let data: SettingsData

    @Environment(\.passFlight) private var flight

    var body: some View {
        if let flight, let colours = data.connectedApps?.colours(of: id) {
            PassOpenGround(look: PassLook(colours), room: flight.room)
        }
    }
}

/// A scrolled page's top fading out under the bar: the ground once more over
/// it, never a mask, which would draw the whole page again every frame
struct PassUnderBar: View {
    let data: SettingsData

    @Environment(\.passFlight) private var flight

    var body: some View {
        if let flight, flight.isScrolled, let id = flight.pages.last {
            let foot = flight.room.openTop - Spacing.s2
            PassPageGround(id: id, data: data)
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
