import Core
import SwiftUI

/// The member's services in their order (the board's numbered rows): drag
/// a row to reorder, or press its grip for the web's Move menu; × removes.
/// Every move is one change of the whole list, saved by the page.
struct YourServicesSection: View {
    let services: [StreamingService]
    let regionInSentence: String
    let onChange: ([StreamingService]) -> Void
    let onRemove: (StreamingService) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: 10) {
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 8, height: 8)
                    .accessibilityHidden(true)
                Text(.yourServices)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(verbatim: services.count.formatted())
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
            }
            .frame(minHeight: 28)
            lede
            VStack(spacing: Spacing.s8) {
                ForEach(services) { service in
                    ServiceOrderRow(
                        service: service,
                        place: (services.firstIndex(of: service) ?? 0) + 1,
                        moves: moves(service),
                        onMove: { step in move(service, step) },
                        onRemove: { onRemove(service) }
                    )
                }
                .reorderable()
            }
            .reorderContainer(for: StreamingService.self) { difference in
                var next = services
                difference.apply(to: &next)
                onChange(next)
            }
        }
    }

    @ViewBuilder
    private var lede: some View {
        Group {
            switch services.count {
            case 0:
                Text(.yourServicesNone(regionInSentence))
            case 1:
                Text(.yourServicesOne)
            default:
                Text("\(Text(.yourServicesMany)) \(Text(.dragToReorder).foregroundStyle(.white.opacity(0.8)))")
            }
        }
        .kitFont(.meta)
        .foregroundStyle(.white.opacity(0.6))
        .fixedSize(horizontal: false, vertical: true)
    }

    private func moves(_ service: StreamingService) -> [ServicesShelf.Move] {
        guard let index = services.firstIndex(of: service) else { return [] }
        return ServicesShelf.moves(at: index, count: services.count)
    }

    private func move(_ service: StreamingService, _ move: ServicesShelf.Move) {
        guard let index = services.firstIndex(of: service) else { return }
        onChange(ServicesShelf.moved(services, from: index, move))
    }
}
