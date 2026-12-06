import Core
import SwiftUI

/// Today's toy (Home · every other section, 10; the web's `Toy`): the
/// day's card, no section header (each card heads itself), on the page
/// margin. A kind with nothing to draw draws nothing, as the web's.
struct ToyCard: View {
    let toy: Home.Toy

    var body: some View {
        switch toy.kind {
        case .versus:
            if let versus = toy.versus, !versus.pairs.isEmpty {
                VersusCard(versus: versus, label: toy.label)
            }
        case .connectedBy:
            if let connected = toy.connectedBy, !connected.paths.isEmpty {
                ConnectedByCard(connected: connected, label: toy.label)
            }
        case .whatsOn:
            if let whatsOn = toy.whatsOn, !whatsOn.channels.isEmpty {
                WhatsOnCard(whatsOn: whatsOn, label: toy.label)
            }
        case .whereSet:
            if let whereSet = toy.whereSet, !whereSet.places.isEmpty {
                WhereSetCard(whereSet: whereSet, label: toy.label)
            }
        case .unknown:
            EmptyView()
        }
    }
}
