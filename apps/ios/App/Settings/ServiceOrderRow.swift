import Core
import SwiftUI

/// One of the member's services (the board's `st-sr`): the grip, its place,
/// its logo and name, and × to remove it. The grip drags at once; a touch
/// and hold anywhere on the row lifts it too (`ServiceDragGesture`). The
/// place opens the web's Move menu, the way to reorder without dragging;
/// VoiceOver gets the same moves as actions on the row.
///
/// A service that can sync (and TMDB's Plex) says where it stands under its
/// name, as the server words it (the web's `RowSync`). Linked, it can't be
/// removed here: ↗ opens its card in Connected apps. Not linked, Connect to
/// sync sits beside ×.
struct ServiceOrderRow: View {
    let service: StreamingService
    let place: Int
    let moves: [ServicesShelf.Move]
    /// Its line and actions; nil for a plain row
    let sync: ServicesSync.Row?
    /// A service that can sync whose row is still being read: a ghost
    /// line, and its actions' room held blank, so no × shows that would
    /// turn out not to be there (the web's `RowAction`)
    let syncPending: Bool
    /// Every row's height, the tallest's: the drag's steps are one row
    let height: CGFloat
    /// Picked up and following the finger.
    let lifted: Bool
    let onMove: (ServicesShelf.Move) -> Void
    let onRemove: () -> Void
    /// Connected apps with the row's card open
    let onOpenCard: (String) -> Void
    /// The row's own height, before it takes every row's
    let onHeight: (CGFloat) -> Void
    let drag: ServiceDragHandlers

    @Environment(\.legibilityWeight) private var legibility
    @State private var size = CGSize.zero

    var body: some View {
        HStack(spacing: 10) {
            // The glyph keeps the board's place (12 in) in a 30 pt target
            GlyphIcon(glyph: .grip16)
                .foregroundStyle(.white.opacity(lifted ? 0.8 : 0.5))
                .padding(.trailing, 2)
                .frame(width: Self.grip.width, height: Self.grip.height, alignment: .trailing)
                .contentShape(.rect)
                .gesture(drag.gesture(hold: 0, size: Self.grip))
                .accessibilityHidden(true)
            moveMenu
            ServiceLogo(service: service, size: 36)
            nameColumn
            actions
        }
        .padding(.leading, 2)
        .padding(.trailing, 6)
        .frame(minHeight: 56)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { onHeight($0) }
        .frame(minHeight: height)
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

    /// The name, and under it the line of a service that can sync: its box
    /// held while it has none (not linked), so the name sits where it would
    /// with one, as the web's.
    private var nameColumn: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: service.name)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white)
                .lineLimit(1)
            if let sync {
                ServiceSyncLine(line: sync.line)
            } else if syncPending {
                ServiceSyncLine.ghost
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private var actions: some View {
        if syncPending {
            // The widest the actions can be: Connect to sync and ×
            Color.clear
                .frame(width: 88, height: 44)
                .accessibilityHidden(true)
        }
        if let sync, let manage = sync.manage {
            Button { onOpenCard(sync.card) } label: {
                GlyphIcon(glyph: .external16)
                    .foregroundStyle(.white)
                    .frame(width: 44, height: 44)
                    // ↗ is a way somewhere, not a removal: filled
                    .background(.white.opacity(0.08), in: .rect(cornerRadius: 10))
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(verbatim: manage))
            .accessibilityAddTraits(.isLink)
        }
        if let sync, let connect = sync.connect {
            // The plug alone, as the web's phone row, so the name keeps its room
            Button { onOpenCard(sync.card) } label: {
                GlyphIcon(glyph: .plug18, size: 13)
                    .foregroundStyle(.white)
                    .frame(width: 44, height: 44)
                    .background(.white.opacity(0.08), in: .circle)
                    .contentShape(.circle)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(verbatim: "\(connect), \(service.name)"))
        }
        if !syncPending, sync?.removable ?? true {
            Button(action: onRemove) {
                GlyphIcon(glyph: .close16)
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(width: 44, height: 44)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(.removeService(service.name)))
        }
    }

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
                // Two digits' room
                .frame(width: 18, height: 44)
                .padding(.leading, 4)
                .padding(.trailing, 8)
                .contentShape(.rect)
        }
        // Midway between the dots and the logo, as the web's (owner, 19
        // Dec): its target takes the row's gaps on both sides
        .padding(.leading, -10)
        .padding(.trailing, -8)
        .disabled(moves.isEmpty)
        .accessibilityLabel(Text(.moveService(service.name)))
    }
}

/// A row's sync line (the web's `RowSyncLine`): one caption line, cut with
/// an ellipsis, the moment worded on this device's clock; its box held
/// empty while the service isn't linked.
private struct ServiceSyncLine: View {
    let line: ServicesSync.Row.Line?

    /// While the row is read: the line's own box, a bar in it
    static var ghost: some View {
        Text(verbatim: "Syncing · Profile")
            .kitFont(.caption)
            .lineLimit(1)
            .placeholderState()
    }

    var body: some View {
        Group {
            if let line {
                StatusLine(dot: dot(line), text: line.words(now: .now), colour: colour(line), size: .row)
            } else {
                Text(verbatim: " ")
                    .kitFont(.caption)
                    .accessibilityHidden(true)
            }
        }
    }

    /// A problem's dot is filled red, as its words are (the web's `danger` tone)
    private func dot(_ line: ServicesSync.Row.Line) -> StatusDot.Kind {
        line.danger ? .receiving(Color(.danger)) : StatusDot.Kind(line.dot, brand: line.brand)
    }

    private func colour(_ line: ServicesSync.Row.Line) -> Color {
        line.danger ? Color(.danger) : .white.opacity(0.6)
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
