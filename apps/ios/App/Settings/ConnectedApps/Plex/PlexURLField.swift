import Core
import SwiftUI

/// The webhook URL (the web's `UrlField`): a black/32 capsule, the URL up
/// to the token and then the mask until Show; Copy always copies the whole
/// URL. The token is read only when asked for, and lives in this view's
/// memory alone.
struct PlexURLField: View {
    let field: PlexCard.URLField
    /// Live: the ring in Plex's gold
    let live: Bool
    let brand: Color
    /// The whole URL while shown; nil draws the mask
    let shown: String?
    let pending: Bool
    let onToggle: () -> Void
    let onCopy: () async -> Bool

    @State private var copied = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Spacing.s8) {
            Text("\(field.prefix)\(Text(verbatim: token).fontWeight(.medium).foregroundStyle(.white))")
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(1)
                .truncationMode(.tail)
                .frame(maxWidth: .infinity, alignment: .leading)
                // The mask isn't read out: the prefix, or the whole URL shown
                .accessibilityLabel(Text(verbatim: shown ?? field.prefix))
            Button(action: onToggle) {
                ConnectionButton.label(
                    shown == nil ? field.words.show : field.words.hide,
                    glyph: shown == nil ? .eye16 : .eyeOff16,
                    .sm
                )
            }
            .buttonStyle(ConnectionButton.style(.sm))
            .disabled(pending)
            Button {
                Task {
                    guard await onCopy() else { return }
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) { copied = true }
                    try? await Task.sleep(for: .seconds(1.6))
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) { copied = false }
                }
            } label: {
                HStack(spacing: ConnectionButton.Kind.sm.gap) {
                    GlyphIcon(glyph: copied ? .check16 : .copy16, size: ConnectionButton.Kind.sm.iconSize, weight: .medium)
                        .foregroundStyle(copied ? Color.cyan : .white.opacity(0.85))
                        .accessibilityHidden(true)
                    Text(verbatim: field.words.copy)
                }
            }
            .buttonStyle(ConnectionButton.style(.sm))
        }
        .padding(.leading, Spacing.s16)
        .padding(.trailing, Spacing.s8)
        .frame(height: 48)
        .background(.black.opacity(0.32), in: .capsule)
        .overlay {
            Capsule().strokeBorder(live ? brand.opacity(0.25) : .white.opacity(0.08), lineWidth: 1)
        }
        .animation(.snappy(duration: 0.2), value: live)
    }

    private var token: String {
        guard let shown else { return field.mask }
        return String(shown.dropFirst(field.prefix.count))
    }
}
