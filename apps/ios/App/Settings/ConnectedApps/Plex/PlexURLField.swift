import Core
import SwiftUI

/// The webhook URL (spec §1.7): a black/30 capsule, 44 tall, the URL up to
/// the token and then the mask until Show (tonal); Copy (white) always
/// copies the whole URL, its glyph a check a moment after. The token is read
/// only when asked for, and lives in this view's memory alone.
struct PlexURLField: View {
    let field: PlexCard.URLField
    /// The whole URL while shown; nil draws the mask
    let shown: String?
    let pending: Bool
    let onToggle: () -> Void
    let onCopy: () async -> Bool
    /// black/30 on the pass; white/5 in the page's group
    var ground: Color = .black.opacity(0.3)

    @State private var copied = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Spacing.s6) {
            Text(verbatim: field.prefix + token)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.85))
                .lineLimit(1)
                .truncationMode(.tail)
                .frame(maxWidth: .infinity, alignment: .leading)
                // The mask isn't read out: the prefix, or the whole URL shown
                .accessibilityLabel(Text(verbatim: shown ?? field.prefix))
            Button(action: onToggle) {
                PassCapsuleLabel(words: shown == nil ? field.words.show : field.words.hide, glyph: shown == nil ? .eye16 : .eyeOff16)
            }
            .buttonStyle(PassCapsule(fill: .tonal))
            .disabled(pending)
            Button {
                Task {
                    guard await onCopy() else { return }
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) { copied = true }
                    try? await Task.sleep(for: .seconds(1.6))
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) { copied = false }
                }
            } label: {
                PassCapsuleLabel(words: field.words.copy, glyph: copied ? .check16 : .copy16)
            }
            .buttonStyle(PassCapsule(fill: .white))
        }
        .padding(.leading, 14)
        .padding(.trailing, Spacing.s4)
        .padding(.vertical, Spacing.s4)
        .frame(minHeight: 44)
        .background(ground, in: .capsule)
    }

    private var token: String {
        guard let shown else { return field.mask }
        return String(shown.dropFirst(field.prefix.count))
    }
}
