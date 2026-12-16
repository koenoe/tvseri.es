import Core
import SwiftUI

/// The services card's toggle tiles, in the services grid's columns.
struct WelcomeServiceTiles: View {
    let services: [StreamingService]
    let picked: Set<Int>
    let columns: Int
    let onToggle: (StreamingService) -> Void

    var body: some View {
        LazyVGrid(columns: WelcomeLayout.serviceColumns(columns), spacing: Spacing.s12) {
            ForEach(services) { service in
                let isPicked = picked.contains(service.id)
                Button {
                    onToggle(service)
                } label: {
                    ServiceTileFace(service: service, picked: isPicked, nameLines: 2)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text(verbatim: service.name))
                .accessibilityAddTraits(isPicked ? [.isSelected] : [])
            }
        }
    }
}
