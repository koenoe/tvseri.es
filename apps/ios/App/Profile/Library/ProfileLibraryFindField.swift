import SwiftUI

/// The web's `FindField` on a shelf: "Find in <shelf>", clearing with its ×.
/// The page's own text field, kept clear of the keyboard (`ProfilePageField`).
/// Settings' finds say what they search (`prompt`, "Filter services").
struct ProfileLibraryFindField: View {
    let title: String
    var prompt: String?
    @Binding var query: String
    var findFocus: FocusState<Bool>.Binding
    var onSubmitQuery: (String) -> Void

    var body: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .search22, size: 15)
                .foregroundStyle(.white.opacity(0.5))
                .accessibilityHidden(true)

            TextField(prompt ?? "Find in \(title)", text: $query)
                .kitFont(.meta)
                .foregroundStyle(.white)
                .submitLabel(.search)
                .focused(findFocus)
                .autocorrectionDisabled()
                .textInputAutocapitalization(.never)

            if !query.isEmpty {
                Button {
                    query = ""
                    onSubmitQuery("")
                } label: {
                    GlyphIcon(glyph: .close16, size: 13)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(minWidth: 32, minHeight: 32)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.horizontal, Spacing.s12)
        .frame(height: 36)
        .background(.white.opacity(0.04), in: .rect(cornerRadius: 10))
        .overlay {
            RoundedRectangle(cornerRadius: 10)
                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
        .id(ProfilePageField.id)
    }
}
