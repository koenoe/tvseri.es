import Core
import SwiftUI

/// The member's services in their order (the board's numbered rows): drag
/// a row by its grip at once, or touch and hold it anywhere to lift it;
/// its place opens the web's Move menu; × removes. While a row is dragged
/// the ones it passes step aside, and the drop is one change of the whole
/// list, saved by the page. A service that can sync says where it stands
/// and leads to its card in Connected apps (`ServiceOrderRow`); the note
/// under the list says why a connected one has no ×.
struct YourServicesSection: View {
    let services: [StreamingService]
    let regionInSentence: String
    /// The rows that can sync (`ServicesSync`); nil while they're read
    /// or when they didn't load
    let sync: ServicesSync?
    /// Being read: a service that can sync holds a ghost line
    let syncPending: Bool
    /// Under the list, while one of the services can sync
    let note: ServicesSync.Note?
    let onChange: ([StreamingService]) -> Void
    let onRemove: (StreamingService) -> Void
    /// Connected apps with a service's card open
    let onOpenCard: (String) -> Void
    /// Connected apps, from the note's link
    let onOpenConnectedApps: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var drag: ServiceDrag?
    /// Each row's own height: a row with a sync line can grow taller with
    /// the text size than one without, and every row takes the tallest's,
    /// so the drag's steps stay one row.
    @State private var rowHeights: [StreamingService.ID: CGFloat] = [:]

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
                Text(verbatim: services.count.grouped)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
            }
            .frame(minHeight: 28)
            lede
            VStack(spacing: Spacing.s8) {
                ForEach(services.enumerated(), id: \.element.id) { index, service in
                    row(service, at: index)
                }
            }
            .onChange(of: services) {
                // The lifted row left the list: the others step back
                if let drag, !services.contains(where: { $0.id == drag.id }) { self.drag = nil }
            }
            .sensoryFeedback(trigger: drag?.id) { old, new in
                // Picked up, then set down: Apple's lift and drop taps.
                new != nil ? .impact(weight: .medium) : old != nil ? .impact(weight: .light) : nil
            }
            .sensoryFeedback(trigger: drag?.to) { old, new in
                old != nil && new != nil ? .selection : nil
            }
            if let note {
                LinkedNote(glyph: .link16, lead: note.lead, link: note.link, end: ".", action: onOpenConnectedApps)
            }
        }
    }

    private func row(_ service: StreamingService, at index: Int) -> some View {
        let lifted = drag?.id == service.id
        return ServiceOrderRow(
            service: service,
            place: index + 1,
            moves: ServicesShelf.moves(at: index, count: services.count),
            sync: sync?.row(for: service),
            syncPending: syncPending && service.connection != nil,
            height: rowHeight,
            lifted: lifted,
            onMove: { move in onChange(ServicesShelf.moved(services, from: index, move)) },
            onRemove: { onRemove(service) },
            onOpenCard: onOpenCard,
            onHeight: { height in
                if rowHeights[service.id] != height { rowHeights[service.id] = height }
            },
            drag: ServiceDragHandlers(
                onLift: { lift(service, from: index) },
                onMove: { follow($0) },
                onDrop: { drop(cancelled: $0) }
            )
        )
        .recordsSnapshotFrame("service-row-\(service.id)")
        .scaleEffect(lifted ? 1.03 : 1)
        .offset(y: offset(at: index, lifted: lifted))
        .zIndex(lifted ? 1 : 0)
    }

    // MARK: Dragging

    /// Every row's height: the tallest of the rows listed now.
    private var rowHeight: CGFloat {
        services.compactMap { rowHeights[$0.id] }.max() ?? 56
    }

    /// Rows apart: one row and the gap below it.
    private var pitch: CGFloat { rowHeight + Spacing.s8 }

    /// The lifted row follows the finger; the ones it has passed step aside.
    private func offset(at index: Int, lifted: Bool) -> CGFloat {
        guard let drag else { return 0 }
        if lifted { return drag.translation }
        return ServicesShelf.shift(at: index, from: drag.from, to: drag.to, pitch: pitch)
    }

    private func lift(_ service: StreamingService, from index: Int) {
        withAnimation(motion) {
            drag = ServiceDrag(id: service.id, from: index, to: index, translation: 0)
        }
    }

    private func follow(_ translation: CGFloat) {
        guard var next = drag else { return }
        // Never further than the list's ends.
        let top = -CGFloat(next.from) * pitch
        let bottom = CGFloat(services.count - 1 - next.from) * pitch
        next.translation = min(max(translation, top), bottom)
        let to = ServicesShelf.dropIndex(from: next.from, translation: next.translation, pitch: pitch, count: services.count)
        if to != next.to {
            next.to = to
            withAnimation(motion) { drag = next }
        } else {
            drag = next
        }
    }

    /// One change of the whole list, in the same move as the rows settle:
    /// the lifted one into its place, the others staying where they stepped.
    private func drop(cancelled: Bool) {
        guard let done = drag else { return }
        withAnimation(motion) {
            drag = nil
            let next = ServicesShelf.dropped(services, id: done.id, at: done.to)
            if !cancelled, done.to != done.from, next != services { onChange(next) }
        }
    }

    private var motion: Animation? {
        reduceMotion ? nil : .snappy(duration: 0.24)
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
}

/// The row being dragged: where it was lifted, the place it is over, and
/// how far it has come.
private struct ServiceDrag {
    let id: StreamingService.ID
    let from: Int
    var to: Int
    var translation: CGFloat
}

