import SwiftUI

/// The one unfold-in-place control (ACTION-AUDIT KT6; the web's
/// `FoldToggle` / `CappedRows` pill): a centred capsule with a 1 pt dashed
/// white/22 edge, its label in `bodySm` 500 white/80, 44 tall (compact 32
/// with a 44 hit). Pressed it takes the web's hover fill (white/6) and the
/// kit's 0.96.
/// - A toggle ("Show all 12" or the place's own words, then "Show fewer"),
///   with the 15 pt chevron turning once open.
/// - An action ("Show 10 more", "Back to 2025"), busy while it loads.
///
/// `row`: the passes' More services (spec, closed `w1`, `p1`), a list row
/// rather than a pill: full width, 52 tall, white/5 at radius 16, the words
/// in `bodySm` 500 white and no chevron; it sits among rows, so it reads as one.
struct FoldPill: View {
    private enum Mode {
        case toggle(label: String, openLabel: String?, expanded: Binding<Bool>)
        case action(title: String, isLoading: Bool, handler: () -> Void)
    }

    private let mode: Mode
    private let compact: Bool
    private var row = false

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// "Show all N", then "Show fewer".
    init(totalCount: Int, expanded: Binding<Bool>, compact: Bool = false) {
        self.init(label: "Show all \(totalCount)", expanded: expanded, compact: compact)
    }

    /// The place's own words folded ("Show all 10 episodes"), then its own
    /// open (the server's "Fewer services") or "Show fewer".
    init(label: String, openLabel: String? = nil, expanded: Binding<Bool>, compact: Bool = false, row: Bool = false) {
        self.mode = .toggle(label: label, openLabel: openLabel, expanded: expanded)
        self.compact = compact
        self.row = row
    }

    init(title: String, isLoading: Bool = false, compact: Bool = false, action: @escaping () -> Void) {
        self.mode = .action(title: title, isLoading: isLoading, handler: action)
        self.compact = compact
    }

    var body: some View {
        if row {
            Button(action: press) {
                Text(verbatim: title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white)
                    .frame(maxWidth: .infinity, minHeight: 52)
                    .background(.white.opacity(0.05), in: .rect(cornerRadius: 16))
                    .contentShape(.rect(cornerRadius: 16))
            }
            .buttonStyle(PassPress(scale: 0.98))
            .accessibilityValue(Text(isExpanded ? String(localized: .expanded) : String(localized: .collapsed)))
        } else {
            pill
        }
    }

    private var pill: some View {
        Button(action: press) {
            HStack(spacing: compact ? Spacing.s6 : Spacing.s8) {
                if isLoading {
                    ProgressView()
                        .tint(.white.opacity(0.8))
                        .scaleEffect(0.8)
                }
                Text(verbatim: title)
                    .kitFont(compact ? .meta : .bodySm, weight: .medium)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                if case .toggle = mode {
                    GlyphIcon(glyph: .chevronDown15, size: compact ? 13 : 15)
                        .rotationEffect(.degrees(isExpanded ? 180 : 0))
                        .accessibilityHidden(true)
                }
            }
            .foregroundStyle(.white.opacity(0.8))
            .padding(.horizontal, compact ? 14 : 22)
            .frame(height: compact ? 32 : 44)
        }
        .buttonStyle(FoldPillStyle(compact: compact))
        .disabled(isLoading)
        .frame(maxWidth: .infinity)
    }

    private var title: String {
        switch mode {
        case let .toggle(label, openLabel, expanded): expanded.wrappedValue ? openLabel ?? String(localized: .showFewer) : label
        case let .action(title, _, _): title
        }
    }

    private var isExpanded: Bool {
        if case let .toggle(_, _, expanded) = mode { return expanded.wrappedValue }
        return false
    }

    private var isLoading: Bool {
        if case let .action(_, loading, _) = mode { return loading }
        return false
    }

    private func press() {
        switch mode {
        case let .toggle(_, _, expanded):
            withAnimation(reduceMotion ? nil : .snappy(duration: 0.28)) {
                expanded.wrappedValue.toggle()
            }
        case let .action(_, _, handler):
            handler()
        }
    }
}

/// The pill's edge and press: the dash drawn natively, the web's hover fill
/// as the press state, a compact pill's hit grown to 44 without moving it.
private struct FoldPillStyle: ButtonStyle {
    let compact: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        let reach: CGFloat = compact ? Spacing.s6 : 0
        configuration.label
            .background(.white.opacity(configuration.isPressed ? 0.06 : 0), in: .capsule)
            .overlay {
                Capsule().strokeBorder(.white.opacity(0.22), style: StrokeStyle(lineWidth: 1, dash: [4, 4]))
            }
            .padding(.vertical, reach)
            .contentShape(.capsule)
            .padding(.vertical, -reach)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
