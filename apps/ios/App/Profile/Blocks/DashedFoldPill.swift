import SwiftUI

/// Web `CappedRows` & incremental `"Show N more"` dashed capsule (`blocks/CappedRows.tsx`):
/// centered `44 pt` (or compact `32 pt` with `44 pt` hit target) capsule with a `1 pt`
/// dashed `.white.opacity(0.22)` stroke. Supports both inline expand/collapse bindings
/// (`"Show all N"` / `"Show fewer"`) and action pagination callbacks.
struct DashedFoldPill: View {
    private enum Mode {
        case toggle(totalCount: Int, expanded: Binding<Bool>)
        case action(title: String, isLoading: Bool, handler: () -> Void)
    }

    private let mode: Mode
    private let compact: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(totalCount: Int, expanded: Binding<Bool>, compact: Bool = false) {
        self.mode = .toggle(totalCount: totalCount, expanded: expanded)
        self.compact = compact
    }

    init(title: String, isLoading: Bool = false, compact: Bool = false, action: @escaping () -> Void) {
        self.mode = .action(title: title, isLoading: isLoading, handler: action)
        self.compact = compact
    }

    var body: some View {
        let pillHeight: CGFloat = compact ? 32 : 44
        let isExpanded: Bool = switch mode {
        case let .toggle(_, expanded): expanded.wrappedValue
        case .action: false
        }
        let isLoading: Bool = switch mode {
        case .toggle: false
        case let .action(_, loading, _): loading
        }
        let labelText: String = switch mode {
        case let .toggle(totalCount, expanded):
            expanded.wrappedValue ? "Show fewer" : "Show all \(totalCount)"
        case let .action(title, _, _):
            title
        }

        Button {
            switch mode {
            case let .toggle(_, expanded):
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.28)) {
                    expanded.wrappedValue.toggle()
                }
            case let .action(_, _, handler):
                handler()
            }
        } label: {
            HStack(spacing: compact ? Spacing.s6 : Spacing.s8) {
                if isLoading {
                    ProgressView()
                        .tint(.white.opacity(0.8))
                        .scaleEffect(0.8)
                }

                Text(labelText)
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
            .frame(height: pillHeight)
            .overlay {
                Capsule()
                    .strokeBorder(
                        .white.opacity(0.22),
                        style: StrokeStyle(lineWidth: 1, dash: [4, 4])
                    )
            }
            .frame(minHeight: 44)
            .contentShape(.capsule)
            .padding(.vertical, compact ? -Spacing.s6 : 0)
        }
        .buttonStyle(.plain)
        .disabled(isLoading)
        .frame(maxWidth: .infinity)
    }
}
