import Core
import SwiftUI

/// One of the member's services (the board's `st-sr`): the grip, its place,
/// its logo and name, and × to remove it. The grip drags at once; a touch
/// and hold anywhere on the row lifts it too (`ServiceDragGesture`). The
/// place opens the web's Move menu, the way to reorder without dragging;
/// VoiceOver gets the same moves as actions on the row.
struct ServiceOrderRow: View {
    let service: StreamingService
    let place: Int
    let moves: [ServicesShelf.Move]
    /// Picked up and following the finger.
    let lifted: Bool
    let onMove: (ServicesShelf.Move) -> Void
    let onRemove: () -> Void
    let drag: ServiceDragHandlers

    @Environment(\.legibilityWeight) private var legibility
    @State private var size = CGSize.zero

    var body: some View {
        HStack(spacing: 10) {
            // The glyph keeps the board's place (12 in) in a 30 pt target,
            // so the place beside it gets a 28 pt one.
            GlyphIcon(glyph: .grip16)
                .foregroundStyle(.white.opacity(lifted ? 0.8 : 0.5))
                .padding(.trailing, 2)
                .frame(width: Self.grip.width, height: Self.grip.height, alignment: .trailing)
                .contentShape(.rect)
                .gesture(drag.gesture(hold: 0, size: Self.grip))
                .accessibilityHidden(true)
            moveMenu
            ServiceLogo(service: service, size: 36)
            Text(verbatim: service.name)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white)
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: onRemove) {
                GlyphIcon(glyph: .close16)
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(width: 44, height: 44)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(.removeService(service.name)))
        }
        .padding(.leading, 2)
        .padding(.trailing, 6)
        .frame(minHeight: 56)
        .background {
            // The lift's fill and shadow on a layer below, as the web's:
            // a shadow on the row itself redraws its text offscreen.
            RoundedRectangle(cornerRadius: 12)
                .fill(.white.opacity(lifted ? 0.08 : 0.04))
                .shadow(color: .black.opacity(lifted ? 0.32 : 0), radius: 16, y: 8)
        }
        .contentShape(.rect)
        .onGeometryChange(for: CGSize.self) { $0.size } action: { size = $0 }
        .gesture(drag.gesture(hold: ServiceDragHandlers.lift, size: size))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: "\(place). \(service.name)"))
        .accessibilityActions {
            ForEach(moves, id: \.self) { move in
                Button(move.title) { onMove(move) }
            }
        }
    }

    private static let grip = CGSize(width: 30, height: 44)

    /// The place, which opens the Move menu (the web's, on its grip).
    private var moveMenu: some View {
        Menu {
            ForEach(moves, id: \.self) { move in
                Button { onMove(move) } label: {
                    Label {
                        Text(move.title)
                    } icon: {
                        move.glyph.systemImage(bold: legibility == .bold)
                    }
                }
            }
        } label: {
            // `ServiceRow`'s place: `text-meta font-semibold text-white/60`.
            Text(verbatim: "\(place)")
                .kitFont(.meta, weight: .semibold)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .frame(width: 18, alignment: .trailing)
                .frame(width: 28, height: 44, alignment: .trailing)
                .contentShape(.rect)
        }
        .disabled(moves.isEmpty)
        .accessibilityLabel(Text(.moveService(service.name)))
    }
}

/// What a press on a row reports to its list.
struct ServiceDragHandlers {
    /// The touch and hold that lifts a row: UIKit's long press.
    static let lift: TimeInterval = 0.5

    let onLift: () -> Void
    let onMove: (CGFloat) -> Void
    let onDrop: (_ cancelled: Bool) -> Void

    func gesture(hold: TimeInterval, size: CGSize) -> ServiceDragGesture {
        ServiceDragGesture(hold: hold, size: size, onLift: onLift, onMove: onMove, onDrop: onDrop)
    }
}

extension ServicesShelf.Move {
    var title: String {
        switch self {
        case .top: String(localized: .moveToTop)
        case .up: String(localized: .moveUp)
        case .down: String(localized: .moveDown)
        case .bottom: String(localized: .moveToBottom)
        }
    }

    var glyph: Glyph {
        switch self {
        case .top: .moveTop16
        case .up: .arrowUp16
        case .down: .arrowDown16
        case .bottom: .moveBottom16
        }
    }
}
