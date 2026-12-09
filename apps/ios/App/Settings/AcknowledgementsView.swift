import SwiftUI

/// The fonts' and packages' licences, as their licences ask: the text ships
/// with the app. One card of rows; a row opens its licence.
struct AcknowledgementsView: View {
    let onOpen: (Acknowledgement) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .acknowledgements))
            VStack(spacing: 0) {
                ForEach(Acknowledgement.all) { item in
                    if item != Acknowledgement.all.first {
                        Rectangle()
                            .fill(.white.opacity(0.12))
                            .frame(height: 0.5)
                    }
                    Button { onOpen(item) } label: {
                        row(item)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, Spacing.cardPad)
            .padding(.vertical, Spacing.s4)
            .background(.white.opacity(0.035), in: .rect(cornerRadius: 16))
            .overlay {
                RoundedRectangle(cornerRadius: 16)
                    .strokeBorder(.white.opacity(0.06), lineWidth: 1)
            }
        }
    }

    private func row(_ item: Acknowledgement) -> some View {
        HStack(spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: item.name)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white)
                Text(verbatim: item.licence)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            GlyphIcon(glyph: .chevronRight13, size: 14)
                .foregroundStyle(.white.opacity(0.4))
                .accessibilityHidden(true)
        }
        .padding(.vertical, Spacing.s12)
        .frame(minHeight: 44)
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}
