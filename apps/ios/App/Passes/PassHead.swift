import SwiftUI

/// A pass's head, 72 tall, the same at rest, moving and opened: the logo
/// tile (44, radius 12), the name and the status line under it, a dot or a
/// mark then `meta` in white/85, each one line that never wraps.
struct PassHead: View {
    let face: PassFace
    /// Room for the slot's button, the pass's own beside the head's
    var showsSlot = true
    /// The logo breathes while the pass is being issued
    var breathing = false

    @Environment(\.dynamicTypeSize) private var typeSize

    static let height: CGFloat = 72
    /// A whole pass's height until it's measured: the faces come as tall
    /// as they are
    static let unmeasured: CGFloat = 4 * height

    /// Two lines of larger type stand taller; the stack steps with them
    static func height(at typeSize: DynamicTypeSize) -> CGFloat {
        let lines = KitFont.title3.lineBox(wide: false, typeSize: typeSize) + KitFont.meta.lineBox(wide: false, typeSize: typeSize)
        return max(height, (lines + 28).rounded(.up))
    }

    /// What's left for the zone in a pass this tall, its padding off
    static func zoneRoom(in height: CGFloat, at typeSize: DynamicTypeSize) -> CGFloat {
        max(0, height - Self.height(at: typeSize) - Spacing.s8 - Spacing.s16)
    }

    var body: some View {
        row(slot: showsSlot) {
            PassLogoTile(logo: face.logo, name: face.name, breathing: breathing)
        } words: {
            Text(verbatim: face.name)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .lineLimit(1)
            if case .connect = face.slot, showsSlot, let short = face.status.line.components(separatedBy: " · ").first {
                // Beside the button that says the rest, whole words over a cut line
                ViewThatFits(in: .horizontal) {
                    line(face.status)
                    line(.init(line: short, dot: face.status.dot))
                }
            } else if face.openedStatus == nil {
                line(face.status)
            } else {
                // Gone with the button beside it
                line(face.status).modifier(PassLeaves(id: face.id, by: 0.33))
            }
        }
        .overlay {
            // Opened, it has the button's room
            if let opened = face.openedStatus {
                row(slot: false) {
                    Color.clear.frame(width: 44)
                } words: {
                    Text(verbatim: face.name).kitFont(.title3).lineLimit(1).hidden()
                    line(opened)
                }
                .modifier(PassComesIn(id: face.id, from: 0.33))
                .accessibilityHidden(true)
            }
        }
    }

    private func row(slot: Bool, @ViewBuilder logo: () -> some View, @ViewBuilder words: () -> some View) -> some View {
        HStack(spacing: Spacing.s16) {
            logo()
            VStack(alignment: .leading, spacing: 0, content: words)
                .frame(maxWidth: .infinity, alignment: .leading)
            if slot, face.slot != .none {
                PassSlotButton(slot: face.slot) {}
                    .hidden()
            }
        }
        .padding(.horizontal, Spacing.s16)
        .frame(height: Self.height(at: typeSize))
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func line(_ status: PassFace.Status) -> some View {
        HStack(spacing: 7) { // the values' 7; no token between 6 and 8
            StatusDot(kind: status.dot)
            Text(verbatim: status.line)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.85))
                .lineLimit(1)
                .truncationMode(.tail)
                .recordsSnapshotFrame("pass-status-\(face.id)")
        }
    }
}

/// The head's one button, 36 high: Connect again in white, Review quiet
struct PassSlotButton: View {
    let slot: PassFace.Slot
    let action: () -> Void

    static let height: CGFloat = 36

    var body: some View {
        switch slot {
        case .none:
            EmptyView()
        case let .connect(label):
            button(label, fill: .white)
        case let .review(label):
            button(label, fill: .tonal)
        }
    }

    private func button(_ label: String, fill: PassCapsule.Fill) -> some View {
        Button(action: action) { Text(verbatim: label).padding(.horizontal, 2) }
            .buttonStyle(PassCapsule(fill: fill))
            .fixedSize()
    }
}

/// The head's logo tile: 44, radius 12. While the pass is being issued it
/// breathes (scale 1 → 1.05, 1.6 s, alternating); Reduce Motion: still.
private struct PassLogoTile: View {
    let logo: PassLogo
    let name: String
    let breathing: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.redactionReasons) private var redaction
    @State private var inhaled = false

    var body: some View {
        tile
            .scaleEffect(inhaled ? 1.05 : 1)
            .onChange(of: breathing && !reduceMotion, initial: true) { _, breathes in
                if breathes {
                    withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) { inhaled = true }
                } else {
                    withAnimation(PassMotion.easeOut(0.2)) { inhaled = false }
                }
            }
            .accessibilityHidden(true)
    }

    @ViewBuilder
    private var tile: some View {
        if redaction.isGhost {
            RoundedRectangle(cornerRadius: 12).fill(.white.opacity(0.1)).frame(width: 44, height: 44)
        } else {
            switch logo {
            case let .url(url): ServiceLogo(logo: url, name: name, size: 44, cornerRadius: 12)
            case let .mark(mark): ServiceLogo(mark: mark, size: 44, cornerRadius: 12)
            }
        }
    }
}
