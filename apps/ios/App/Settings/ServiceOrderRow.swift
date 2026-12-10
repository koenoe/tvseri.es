import Core
import SwiftUI

/// One of the member's services (the board's `st-sr`): the grip with the
/// Move menu, its place, its logo and name, and × to remove it. VoiceOver
/// gets the moves as actions on the row.
struct ServiceOrderRow: View {
    let service: StreamingService
    let place: Int
    let moves: [ServicesShelf.Move]
    let onMove: (ServicesShelf.Move) -> Void
    let onRemove: () -> Void

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        HStack(spacing: 10) {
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
                GlyphIcon(glyph: .grip16)
                    .foregroundStyle(.white.opacity(0.5))
                    .frame(width: 40, height: 44)
                    .contentShape(.rect)
            }
            .disabled(moves.isEmpty)
            .accessibilityLabel(Text(.moveService(service.name)))
            // `ServiceRow`'s place: `text-meta font-semibold text-white/60`.
            Text(verbatim: "\(place)")
                .kitFont(.meta, weight: .semibold)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .frame(width: 18, alignment: .trailing)
                .accessibilityHidden(true)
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
        .background(.white.opacity(0.04), in: .rect(cornerRadius: 12))
        .contentShape(.dragPreview, .rect(cornerRadius: 12))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: "\(place). \(service.name)"))
        .accessibilityActions {
            ForEach(moves, id: \.self) { move in
                Button(move.title) { onMove(move) }
            }
        }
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
